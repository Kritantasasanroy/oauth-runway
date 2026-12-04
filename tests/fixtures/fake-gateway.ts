import type { ComposioGateway, ModelSession, SearchHit, ToolkitDetails } from "@/composio/gateway";
import type { ModelReply, ModelRequest } from "@/composio/python";
import type { GuideRecord } from "@/guides/schema";
import type { GuideStore } from "@/guides/store";
import { dropboxDraft } from "./draft";
import { dropboxExtraction, GUIDE_URL } from "./evidence";

const hits: SearchHit[] = [
  { url: GUIDE_URL, title: "Dropbox developer guide", snippet: "" },
  { url: "https://www.dropbox.com/developers/support", title: "Dropbox support", snippet: "" },
  { url: "https://www.dropbox.com/developers/oauth-guide", title: "Dropbox OAuth guide", snippet: "" },
];

const page = `When you start building an app on the DBX Platform, you'll need to create a Dropbox app in the Developer Console.
It's given development status and can only be linked to your own account. {code} $secret
${"More guidance about scopes and branding follows. ".repeat(10)}`;

export class FakeGateway implements ComposioGateway {
  readonly batches: ModelRequest[][] = [];
  blockedPage: string | null = null;
  draftReplies: string[] = [JSON.stringify(dropboxDraft())];
  hits = hits;
  readonly budgets: number[] = [];
  closed = 0;
  toolkitFailure: Error | null = null;

  async search(): Promise<SearchHit[]> {
    return this.hits;
  }

  async read(): Promise<string> {
    return page;
  }

  openModelSession(): ModelSession {
    return {
      ask: async (requests, budgetMs) => {
        this.budgets.push(budgetMs);
        return this.reply(requests);
      },
      close: async () => {
        this.closed += 1;
      },
    };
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
      const content = id === "draft" ? (this.draftReplies.shift() ?? "") : JSON.stringify(dropboxExtraction());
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
