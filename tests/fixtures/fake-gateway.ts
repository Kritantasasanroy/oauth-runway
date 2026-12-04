import type { ComposioGateway, Sandbox, SearchHit, ToolkitDetails } from "@/composio/gateway";
import type { FetchedPage, ModelReply, ModelRequest } from "@/composio/python";
import type { GuideRecord } from "@/guides/schema";
import type { GuideStore } from "@/guides/store";
import { dropboxDraft } from "./draft";
import { dropboxExtraction, guidePage, GUIDE_URL } from "./evidence";

const hits: SearchHit[] = [
  { url: GUIDE_URL, title: "Dropbox developer guide", snippet: "" },
  { url: "https://www.dropbox.com/developers/support", title: "Dropbox support", snippet: "" },
  { url: "https://www.dropbox.com/developers/oauth-guide", title: "Dropbox OAuth guide", snippet: "" },
];

const page = `${guidePage}\n{code} $secret`;

export class FakeGateway implements ComposioGateway {
  readonly batches: ModelRequest[][] = [];
  blockedPage: string | null = null;
  draftReplies: string[] = [JSON.stringify(dropboxDraft())];
  hits = hits;
  searchFailure: Error | null = null;
  extraction = dropboxExtraction();
  readonly budgets: number[] = [];
  closed = 0;
  refuseCode = false;
  readerCalls = 0;
  readonly fetched: string[] = [];
  directPage: (url: string) => string = () => page;
  directFailure: Error | null = null;
  toolkitFailure: Error | null = null;

  async search(): Promise<SearchHit[]> {
    if (this.searchFailure !== null) {
      throw this.searchFailure;
    }
    return this.hits;
  }

  async read(): Promise<string> {
    this.readerCalls += 1;
    return page;
  }

  openSandbox(): Sandbox {
    return {
      ask: async (requests, budgetMs) => {
        if (this.refuseCode && requests.some((request) => request.prompt.includes("$secret"))) {
          throw new Error("403 <!DOCTYPE html>");
        }
        this.budgets.push(budgetMs);
        return this.reply(requests);
      },
      fetchPages: async (urls) => this.fetch(urls),
      close: async () => {
        this.closed += 1;
      },
    };
  }

  private fetch(urls: readonly string[]): FetchedPage[] {
    if (this.directFailure !== null) {
      throw this.directFailure;
    }
    this.fetched.push(...urls);
    return urls.map((url) => ({ url, status: 200, content: this.directPage(url), error: null }));
  }

  async toolkit(slug: string): Promise<ToolkitDetails> {
    if (this.toolkitFailure !== null) {
      throw this.toolkitFailure;
    }
    return { slug, name: slug, meta: {}, isLocalToolkit: false, composioManagedAuthSchemes: ["OAUTH2"] };
  }

  private reply(requests: ModelRequest[]): ModelReply[] {
    this.batches.push(requests);
    return requests.map(({ id }) => {
      if (id === this.blockedPage) {
        return { id, error: "HTTP Error 403: Forbidden", content: null };
      }
      const content = id === "draft" ? (this.draftReplies.shift() ?? "") : JSON.stringify(this.extraction);
      return { id, error: null, content };
    });
  }
}

export class MemoryGuideStore implements GuideStore {
  readonly saved = new Map<string, GuideRecord>();

  async get(slug: string): Promise<GuideRecord | null> {
    return this.saved.get(slug) ?? null;
  }

  async put(record: GuideRecord): Promise<void> {
    this.saved.set(record.slug, record);
  }
}
