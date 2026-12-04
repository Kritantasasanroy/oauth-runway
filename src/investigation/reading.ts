import { ComposioError } from "@/composio/errors";
import type { ComposioGateway, Sandbox } from "@/composio/gateway";

import { MIN_PAGE_CHARS } from "./pages";

const SCRIPT_FETCH_BUDGET_MS = 90_000;

export class PageReader {
  private readonly sandbox: Sandbox;

  constructor(private readonly gateway: ComposioGateway) {
    this.sandbox = gateway.openSandbox();
  }

  async read(url: string): Promise<string> {
    const direct = await this.readDirectly(url);
    return direct.length >= MIN_PAGE_CHARS ? direct : this.gateway.read(url);
  }

  close(): Promise<void> {
    return this.sandbox.close();
  }

  private async readDirectly(url: string): Promise<string> {
    try {
      const [page] = await this.sandbox.fetchPages([url], SCRIPT_FETCH_BUDGET_MS);
      return page?.content ?? "";
    } catch (error) {
      if (!(error instanceof ComposioError)) {
        throw error;
      }
      console.warn(`Direct fetching failed for ${url}, using the page reader: ${error.message}`);
      return "";
    }
  }
}
