import { setTimeout as delay } from "node:timers/promises";
import { APIConnectionTimeoutError } from "@composio/client";
import { Composio, type ToolkitRetrieveResponse } from "@composio/core";
import { z } from "zod";
import { PublicFirst } from "./fallback";
import {
  fetchCell,
  fetchedPagesSchema,
  modelCell,
  readCellOutput,
  readFetchOutput,
  type FetchedPage,
  type ModelReply,
  type ModelRequest,
} from "./python";

const USER_ID = "oauth-runway";
const APP_TITLE = "OAuth Runway";
const KEENABLE_VERSION = "00000000_00";
const CELL_TIMEOUT_MS = 200_000;
const SHORTEST_USEFUL_CELL_MS = 10_000;
const BUSY_PAUSE_MS = 15_000;
const SANDBOXES_BUSY = /concurrent sandbox limit/i;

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

export interface Sandbox {
  ask(requests: ModelRequest[], budgetMs: number): Promise<ModelReply[]>;
  fetchPages(urls: readonly string[], budgetMs: number): Promise<FetchedPage[]>;
  close(): Promise<void>;
}

export type ToolkitDetails = ToolkitRetrieveResponse;

export interface ComposioGateway {
  search(query: string, site: string | null): Promise<SearchHit[]>;
  read(url: string): Promise<string>;
  openSandbox(): Sandbox;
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

class WorkbenchSession implements Sandbox {
  private sessionId: string | null = null;

  constructor(private readonly composio: Composio) {}

  ask(requests: ModelRequest[], budgetMs: number): Promise<ModelReply[]> {
    return this.cell(modelCell(requests), "Read sources", budgetMs, readCellOutput);
  }

  async fetchPages(urls: readonly string[], budgetMs: number): Promise<FetchedPage[]> {
    const file = await this.cell(fetchCell(urls), "Fetch documentation", budgetMs, readFetchOutput);
    const response = await fetch(file, { signal: AbortSignal.timeout(budgetMs) });
    if (!response.ok) {
      throw new CellError(`Collecting the fetched pages failed with status ${response.status}`);
    }
    return fetchedPagesSchema.parse(await response.json());
  }

  private async cell<Result>(
    code: string,
    thought: string,
    budgetMs: number,
    read: (stdout: string) => Result | null,
  ): Promise<Result> {
    const deadline = Date.now() + budgetMs;
    try {
      return await this.runCell(code, thought, budgetMs, read);
    } catch (first) {
      if (!isRetryableCellFailure(first)) {
        throw first;
      }
      const pause = SANDBOXES_BUSY.test(String(first)) ? BUSY_PAUSE_MS : 0;
      if (deadline - Date.now() - pause < SHORTEST_USEFUL_CELL_MS) {
        throw first;
      }
      await this.close();
      await delay(pause);
      try {
        return await this.runCell(code, thought, deadline - Date.now(), read);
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

  private async runCell<Result>(
    code: string,
    thought: string,
    budgetMs: number,
    read: (stdout: string) => Result | null,
  ): Promise<Result> {
    this.sessionId ??= (await this.composio.create(USER_ID)).sessionId;
    const response = await this.composio.getClient().toolRouter.session.execute(
      this.sessionId,
      { tool_slug: "COMPOSIO_REMOTE_WORKBENCH", arguments: { code_to_execute: code, thought } },
      { timeout: Math.min(CELL_TIMEOUT_MS, budgetMs) },
    );
    const execution = executionSchema.parse(response);
    const result = execution.data?.stdout === undefined ? null : read(execution.data.stdout);
    if (result === null) {
      throw new CellError(`The workbench returned no result: ${JSON.stringify(execution.error ?? "empty output")}`);
    }
    return result;
  }
}

export class LiveComposioGateway implements ComposioGateway {
  private readonly composio: Composio;
  private readonly searchRoute = new PublicFirst();

  constructor(apiKey: string) {
    this.composio = new Composio({ apiKey, toolkitVersions: { keenable: KEENABLE_VERSION } });
  }

  async search(query: string, site: string | null): Promise<SearchHit[]> {
    const data = await this.runKeenable("KEENABLE_SEARCH_WEB", {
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
    return pageSchema.parse(await this.runKeenable("KEENABLE_FETCH_URL", { url })).content;
  }

  openSandbox(): Sandbox {
    return new WorkbenchSession(this.composio);
  }

  toolkit(slug: string): Promise<ToolkitDetails> {
    return this.composio.toolkits.get(slug);
  }

  private runKeenable(tool: string, input: Record<string, unknown>): Promise<unknown> {
    return this.searchRoute.run(
      () => this.runTool(`${tool}_PUBLIC`, input),
      () => this.runTool(tool, input),
    );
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
