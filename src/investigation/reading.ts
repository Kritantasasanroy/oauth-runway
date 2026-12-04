import type { ComposioGateway, Sandbox } from "@/composio/gateway";

const SCRIPT_FETCH_BUDGET_MS = 90_000;
const MIN_PAGE_CHARS = 400;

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
      console.warn(`Direct fetching failed for ${url}, using the page reader: ${String(error)}`);
      return "";
    }
  }
}
