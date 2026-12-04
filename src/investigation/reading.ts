import type { ComposioGateway } from "@/composio/gateway";

const SCRIPT_FETCH_BUDGET_MS = 90_000;
const MIN_PAGE_CHARS = 400;

export async function readPage(gateway: ComposioGateway, url: string): Promise<string> {
  const sandbox = gateway.openSandbox();
  try {
    const [page] = await sandbox.fetchPages([url], SCRIPT_FETCH_BUDGET_MS);
    return page !== undefined && page.content.length >= MIN_PAGE_CHARS ? page.content : await gateway.read(url);
  } finally {
    await sandbox.close();
  }
}
