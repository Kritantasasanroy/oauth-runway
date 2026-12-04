import { APIConnectionTimeoutError } from "@composio/client";
import { Composio, type ToolkitRetrieveResponse } from "@composio/core";
import { z } from "zod";
import { modelCell, readCellOutput, type ModelReply, type ModelRequest } from "./python";

const USER_ID = "oauth-runway";
const APP_TITLE = "OAuth Runway";
const KEENABLE_VERSION = "00000000_00";
const CELL_TIMEOUT_MS = 200_000;
const SHORTEST_USEFUL_CELL_MS = 10_000;

const searchSchema = z.object({
  results: z.array(z.object({ url: z.string(), title: z.string().nullish(), snippet: z.string().nullish() })),
});
const pageSchema = z.object({ content: z.string() });
const executionSchema = z.object({
  data: z.object({ stdout: z.string().optional() }).optional(),
  error: z.unknown().optional(),
});

export interface SearchHit {
  url: string;
  title: string;
  snippet: string;
}

export interface ModelSession {
  ask(requests: ModelRequest[], budgetMs: number): Promise<ModelReply[]>;
  close(): Promise<void>;
}

export type ToolkitDetails = ToolkitRetrieveResponse;

export interface ComposioGateway {
  search(query: string, site: string | null): Promise<SearchHit[]>;
  read(url: string): Promise<string>;
  openModelSession(): ModelSession;
  toolkit(slug: string): Promise<ToolkitDetails>;
}

export class ComposioError extends Error {
  override name = "ComposioError";
}

export class CellError extends ComposioError {
  override name = "CellError";
}

function isRetryableCellFailure(error: unknown): boolean {
  return error instanceof CellError || error instanceof APIConnectionTimeoutError;
}

class WorkbenchSession implements ModelSession {
  private sessionId: string | null = null;

  constructor(private readonly composio: Composio) {}

  async ask(requests: ModelRequest[], budgetMs: number): Promise<ModelReply[]> {
    const deadline = Date.now() + budgetMs;
    try {
      return await this.runCell(requests, budgetMs);
    } catch (first) {
      const left = deadline - Date.now();
      if (!isRetryableCellFailure(first) || left < SHORTEST_USEFUL_CELL_MS) {
        throw first;
      }
      await this.close();
      try {
        return await this.runCell(requests, left);
      } catch (second) {
        throw new CellError(`The workbench failed twice: ${String(second)}`, { cause: first });
      }
    }
  }

  async close(): Promise<void> {
    if (this.sessionId === null) {
      return;
    }
    const sessionId = this.sessionId;
    this.sessionId = null;
    await this.composio.getClient().toolRouter.session.delete(sessionId);
  }

  private async runCell(requests: ModelRequest[], budgetMs: number): Promise<ModelReply[]> {
    this.sessionId ??= (await this.composio.create(USER_ID)).sessionId;
    const response = await this.composio.getClient().toolRouter.session.execute(
      this.sessionId,
      { tool_slug: "COMPOSIO_REMOTE_WORKBENCH", arguments: { code_to_execute: modelCell(requests), thought: "Read sources" } },
      { timeout: Math.min(CELL_TIMEOUT_MS, budgetMs) },
    );
    const execution = executionSchema.parse(response);
    const stdout = execution.data?.stdout;
    const replies = stdout === undefined ? null : readCellOutput(stdout);
    if (replies === null) {
      throw new CellError(`The workbench returned no result: ${JSON.stringify(execution.error ?? "empty output")}`);
    }
    return replies;
  }
}

export class LiveComposioGateway implements ComposioGateway {
  private readonly composio: Composio;

  constructor(apiKey: string) {
    this.composio = new Composio({ apiKey, toolkitVersions: { keenable: KEENABLE_VERSION } });
  }

  async search(query: string, site: string | null): Promise<SearchHit[]> {
    const data = await this.runTool("KEENABLE_SEARCH_WEB_PUBLIC", {
      query,
      max_results: 8,
      snippet_max_length: 600,
      ...(site === null ? {} : { site }),
    });
    return searchSchema
      .parse(data)
      .results.map((hit) => ({ url: hit.url, title: hit.title ?? "", snippet: hit.snippet ?? "" }));
  }

  async read(url: string): Promise<string> {
    return pageSchema.parse(await this.runTool("KEENABLE_FETCH_URL_PUBLIC", { url })).content;
  }

  openModelSession(): ModelSession {
    return new WorkbenchSession(this.composio);
  }

  toolkit(slug: string): Promise<ToolkitDetails> {
    return this.composio.toolkits.get(slug);
  }

  private async runTool(slug: string, input: Record<string, unknown>): Promise<unknown> {
    const result = await this.composio.tools.execute(slug, {
      userId: USER_ID,
      arguments: { ...input, keenable_title: APP_TITLE },
    });
    if (!result.successful) {
      throw new ComposioError(`${slug} failed: ${result.error ?? "no reason given"}`);
    }
    return result.data;
  }
}

export function gatewayFromEnvironment(): LiveComposioGateway {
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    throw new ComposioError("COMPOSIO_API_KEY is not set");
  }
  return new LiveComposioGateway(apiKey);
}
