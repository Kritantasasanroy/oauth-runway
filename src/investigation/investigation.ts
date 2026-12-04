import type { ToolkitCatalog } from "@/composio/catalog";
import type { ComposioGateway, Sandbox, SearchHit } from "@/composio/gateway";
import type { ModelReply } from "@/composio/python";
import { ComposioError } from "@/composio/errors";
import { isLimitError } from "@/composio/fallback";
import { z } from "zod";
import { toComposioInfo } from "@/composio/toolkit";
import { registrableDomain } from "@/domain/app";
import { Guide } from "@/domain/guide";
import type { Library } from "@/domain/library";
import type { ComposioInfo, GuideRecord } from "@/guides/schema";
import type { GuideStore } from "@/guides/store";
import { mapWithLimit } from "./concurrency";
import { indexAddresses, relevantLinks, seedHits } from "./discovery";
import { assembleGuide, DraftError, type AppIdentity } from "./draft";
import { InvestigationError, type RunEvent, type Stage } from "./events";
import { FactSheet, parseExtraction, type Extraction } from "./facts";
import { cleanText, inferOfficialDomains, mentionsApp, MIN_PAGE_CHARS, PageSet, rankCandidates, type Candidate, type Page } from "./pages";
import { draftPrompt, extractPrompt, repairPrompt } from "./prompts";
import { searchQueries } from "./queries";
import { identify, type Subject } from "./subject";

const SEARCHES_AT_ONCE = 4;
const READS_AT_ONCE = 6;
const MIN_PAGES = 3;
const MIN_FACTS = 5;
const ENOUGH_CANDIDATES = 6;
const FETCH_BUDGET_MS = 60_000;
const BLOCKED_REQUEST = /\b403\b/;
const REUSE_DAYS = 14;
const OPTIONAL_WORK_DEADLINE_MS = 240_000;
const RUN_BUDGET_MS = 280_000;
const SHORTEST_USEFUL_CELL_MS = 10_000;
const DAY_MS = 86_400_000;

export interface InvestigationDependencies {
  gateway: ComposioGateway;
  store: GuideStore;
  library: Library;
  catalog: ToolkitCatalog;
  now: () => Date;
}

function serviceFailure(error: unknown): string {
  if (!(error instanceof ComposioError)) {
    throw error;
  }
  return error.message;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function searchOutage(subject: Subject, failures: readonly string[]): string {
  if (failures.length === 0) {
    return `I couldn't find enough pages about ${subject.name}. Try its website address.`;
  }
  const cause = failures.some(isLimitError)
    ? "Web search has hit its shared hourly limit"
    : "Web search is unavailable right now";
  const advice =
    subject.docDomains.length === 0
      ? "Paste the app's website address so I can read its docs directly, or try again later."
      : "I couldn't find its documentation without it. Please try again later.";
  return `${cause}. ${advice}`;
}

export class Investigation {
  private startedAt = 0;

  constructor(
    private readonly deps: InvestigationDependencies,
    private readonly emit: (event: RunEvent) => void,
  ) {}

  async run(query: string, force: boolean): Promise<GuideRecord> {
    this.startedAt = this.deps.now().getTime();
    const subject = this.identify(query);
    const existing = await this.stage("identify", () => this.deps.store.get(subject.slug));
    if (existing !== null && this.canReuse(existing, force)) {
      const note = existing.status === "reviewed" ? "I reviewed this guide by hand, so a run doesn't replace it. It was" : "Found a guide";
      this.progress("identify", `${note} checked on ${existing.checkedOn}`);
      this.emit({ type: "done", slug: existing.slug });
      return existing;
    }
    const drafted = await this.withSandbox(async (sandbox) => {
      const candidates = await this.stage("search", () => this.search(subject, existing, sandbox));
      const pages = await this.stage("read", () => this.read(candidates, sandbox));
      const extractions = await this.stage("extract", () => this.extract(subject, pages, sandbox));
      const sheet = this.verify(pages, extractions);
      return this.stage("draft", () => this.draft(subject, sheet, sandbox));
    });
    const record = await this.stage("rate", () => this.rate(subject, drafted));
    this.announce("save", "Saving the guide");
    await this.stage("save", () => this.deps.store.put(record));
    this.emit({ type: "done", slug: record.slug });
    return record;
  }

  private async withSandbox<Result>(work: (sandbox: Sandbox) => Promise<Result>): Promise<Result> {
    const sandbox = this.deps.gateway.openSandbox();
    try {
      return await work(sandbox);
    } finally {
      await this.release(sandbox);
    }
  }

  private async release(sandbox: Sandbox): Promise<void> {
    try {
      await sandbox.close();
    } catch (error) {
      // Releasing the sandbox is housekeeping; failing it must not discard a finished run.
      this.progress("draft", `Couldn't release the sandbox: ${serviceFailure(error)}`);
    }
  }

  private identify(query: string): Subject {
    this.announce("identify", `Looking up ${query.trim()}`);
    const subject = identify(query, this.deps.library, this.deps.catalog);
    if (subject.composioToolkit !== null) {
      this.progress("identify", `Matched Composio toolkit ${subject.composioToolkit}`);
    }
    return subject;
  }

  private async search(subject: Subject, existing: GuideRecord | null, sandbox: Sandbox): Promise<Candidate[]> {
    this.announce("search", "Searching for official docs");
    const { results, failures } = await this.askSearch(subject);
    const found = results.flat();
    const outage = failures.length * 2 > results.length;
    if (!outage && !subject.inLibrary && !found.some((hit) => mentionsApp(hit, subject.name))) {
      throw new InvestigationError("identify", `I couldn't find an app called "${subject.name}". Try its website address.`);
    }
    const known = seedHits([
      ...subject.docPages,
      ...(existing?.sources.map((source) => source.url) ?? []),
      ...(subject.composioGuide === null ? [] : [subject.composioGuide]),
    ]);
    const domains = subject.docDomains.length > 0 ? subject.docDomains : inferOfficialDomains(found, subject.name);
    let candidates = rankCandidates([known, ...results], domains);
    if (outage || candidates.length < ENOUGH_CANDIDATES) {
      candidates = rankCandidates([known, ...results, await this.discover(subject, sandbox)], domains);
    }
    if (candidates.length < MIN_PAGES) {
      throw new InvestigationError("search", searchOutage(subject, failures));
    }
    const official = candidates.filter((candidate) => candidate.official).length;
    this.progress("search", `Picked ${candidates.length} pages, ${official} official`);
    return candidates;
  }

  private async askSearch(subject: Subject): Promise<{ results: SearchHit[][]; failures: string[] }> {
    const queries = searchQueries(subject.name, subject.provider, subject.docDomains[0] ?? null);
    const failures: string[] = [];
    const answers = await mapWithLimit(queries, SEARCHES_AT_ONCE, async ({ query, site }): Promise<SearchHit[]> => {
      try {
        return await this.deps.gateway.search(query, site);
      } catch (error) {
        failures.push(serviceFailure(error));
        return [];
      }
    });
    if (failures.length > 0) {
      const reason = failures.some(isLimitError) ? "the shared search limit" : failures[0]!.slice(0, 120);
      this.progress("search", `${failures.length} of ${queries.length} searches failed: ${reason}`);
    }
    const results = answers.map((hits) => hits.filter((hit) => URL.canParse(hit.url)));
    return { results, failures };
  }

  private async discover(subject: Subject, sandbox: Sandbox): Promise<SearchHit[]> {
    const addresses = indexAddresses(subject);
    if (addresses.length === 0) {
      return [];
    }
    this.progress("search", "Looking through the documentation index on the app's own site");
    const indexes = await this.fetchOrNone(addresses, sandbox, "search");
    const links = relevantLinks([...indexes.values()], subject.docDomains);
    this.progress("search", `The site's index lists ${links.length} relevant pages`);
    return links;
  }

  private async read(candidates: Candidate[], sandbox: Sandbox): Promise<PageSet> {
    this.announce("read", `Reading ${candidates.length} pages`);
    const direct = await this.fetchOrNone(candidates.map((candidate) => candidate.url), sandbox, "read");
    const contents = await mapWithLimit(candidates, READS_AT_ONCE, async (candidate) => {
      const content = direct.get(candidate.url) ?? "";
      return { candidate, content: content.length >= MIN_PAGE_CHARS ? content : await this.readThroughReader(candidate.url) };
    });
    const pages = PageSet.of(contents);
    if (pages.size < MIN_PAGES) {
      throw new InvestigationError("read", `Only ${pages.size} pages could be read, which is too few for a guide.`);
    }
    this.progress("read", `Read ${pages.size} pages`);
    return pages;
  }

  private async fetchOrNone(urls: readonly string[], sandbox: Sandbox, stage: Stage): Promise<Map<string, string>> {
    try {
      const fetched = await sandbox.fetchPages(urls, this.fetchBudget(stage));
      return new Map(fetched.map((page) => [page.url, page.content]));
    } catch (error) {
      // Direct fetching is the fast route; search results and the page reader can still carry the run without it.
      this.progress(stage, `Direct fetching failed: ${serviceFailure(error).slice(0, 120)}`);
      return new Map();
    }
  }

  private async readThroughReader(url: string): Promise<string> {
    try {
      return await this.deps.gateway.read(url);
    } catch (error) {
      const reason = serviceFailure(error);
      this.progress("read", `Couldn't read ${url}${isLimitError(error) ? "" : `: ${reason.slice(0, 120)}`}`);
      return "";
    }
  }

  private async extract(subject: Subject, pages: PageSet, sandbox: Sandbox): Promise<Map<string, Extraction>> {
    this.announce("extract", "Pulling out facts with quotes");
    const ask = (batch: readonly Page[], level: "normal" | "strict") =>
      sandbox.ask(
        batch.map((page) => ({ id: page.sourceId, prompt: extractPrompt(subject.name, page.url, cleanText(page.raw, level)) })),
        this.cellBudget("extract"),
      );
    let replies: ModelReply[];
    try {
      replies = await ask(pages.pages, "normal");
    } catch (error) {
      // Composio's firewall can refuse a whole request over code-like page text; stripping that text gets it through.
      if (!BLOCKED_REQUEST.test(serviceFailure(error))) {
        throw error;
      }
      this.progress("extract", "The pages held code the sandbox refused, so I'm sending them as plain text");
      replies = await ask(pages.pages, "strict");
    }
    const blocked = pages.pages.filter((page) => replies.some((reply) => reply.id === page.sourceId && reply.error?.includes("403")));
    const retried = blocked.length > 0 && this.hasTimeForRetries() ? await ask(blocked, "strict") : [];
    const latest = new Map<string, ModelReply>([...replies, ...retried].map((reply) => [reply.id, reply]));
    const extractions = new Map<string, Extraction>();
    for (const reply of latest.values()) {
      const extraction = this.readExtraction(reply, pages);
      if (extraction !== null) {
        extractions.set(reply.id, extraction);
      }
    }
    return extractions;
  }

  private readExtraction(reply: ModelReply, pages: PageSet): Extraction | null {
    const url = pages.bySourceId(reply.id)?.url ?? reply.id;
    if (reply.content === null) {
      this.progress("extract", `Skipped ${url}: ${reply.error ?? "no reply"}`);
      return null;
    }
    try {
      return parseExtraction(reply.content);
    } catch (error) {
      if (!(error instanceof SyntaxError || error instanceof z.ZodError)) {
        throw error;
      }
      this.progress("extract", `Skipped ${url}: its facts came back malformed (${error.message.slice(0, 80)})`);
      return null;
    }
  }

  private verify(pages: PageSet, extractions: Map<string, Extraction>): FactSheet {
    this.announce("verify", "Checking quotes against the pages");
    const sheet = FactSheet.verify(pages, extractions);
    this.progress("verify", `${sheet.facts.length} of ${sheet.quoted} quotes found word for word`);
    if (sheet.facts.length < MIN_FACTS) {
      throw new InvestigationError("verify", `Only ${sheet.facts.length} facts could be checked, too few for a useful guide.`);
    }
    return sheet;
  }

  private async draft(subject: Subject, sheet: FactSheet, sandbox: Sandbox): Promise<GuideRecord> {
    this.announce("draft", "Writing the guide");
    const app = this.identityOf(subject, sheet);
    const checkedOn = this.deps.now().toISOString().slice(0, 10);
    const first = await this.askOnce(sandbox, draftPrompt(subject.name, sheet.facts, sheet.sources, sheet.offersNoOAuth));
    try {
      return assembleGuide(first, app, sheet, checkedOn);
    } catch (error) {
      if (!(error instanceof DraftError) || !this.hasTimeForRetries()) {
        throw error;
      }
      this.progress("draft", `Fixing ${error.problems.length} problems in the draft`);
      const second = await this.askOnce(sandbox, repairPrompt(error.problems, first));
      return assembleGuide(second, app, sheet, checkedOn);
    }
  }

  private async askOnce(sandbox: Sandbox, prompt: string): Promise<string> {
    const [reply] = await sandbox.ask([{ id: "draft", prompt }], this.cellBudget("draft"));
    if (!reply?.content) {
      throw new InvestigationError("draft", `The guide could not be written: ${reply?.error ?? "no reply"}`);
    }
    return reply.content;
  }

  private identityOf(subject: Subject, sheet: FactSheet): AppIdentity {
    const evidence = sheet.sources.find((source) => source.official) ?? sheet.sources[0]!;
    const { slug, name, provider, category, composioToolkit } = subject;
    const website = subject.website ?? `https://${registrableDomain(new URL(evidence.url).hostname)}`;
    return { slug, name, provider, category, composioToolkit, website };
  }

  private async rate(subject: Subject, record: GuideRecord): Promise<GuideRecord> {
    this.announce("rate", "Rating difficulty");
    const composio = await this.composioInfo(subject, record.checkedOn);
    this.progress("rate", `Rated ${new Guide(record).difficultyLabel()}`);
    return { ...record, composio };
  }

  private async composioInfo(subject: Subject, checkedOn: string): Promise<ComposioInfo | null> {
    if (subject.composioToolkit === null) {
      return null;
    }
    try {
      const toolkit = await this.deps.gateway.toolkit(subject.composioToolkit);
      return toComposioInfo(toolkit, subject.composioGuide, checkedOn);
    } catch (error) {
      // The guide is already written and paid for; save it without the Composio panel.
      this.progress("rate", `Couldn't read Composio's details: ${serviceFailure(error)}`);
      return null;
    }
  }

  private canReuse(record: GuideRecord, force: boolean): boolean {
    const age = this.deps.now().getTime() - Date.parse(record.checkedOn);
    return record.status === "reviewed" || (!force && age < REUSE_DAYS * DAY_MS);
  }

  private cellBudget(stage: Stage): number {
    const left = RUN_BUDGET_MS - (this.deps.now().getTime() - this.startedAt);
    if (left < SHORTEST_USEFUL_CELL_MS) {
      throw new InvestigationError(stage, "The run took too long to finish. Try again.");
    }
    return left;
  }

  private fetchBudget(stage: Stage): number {
    return Math.min(FETCH_BUDGET_MS, this.cellBudget(stage));
  }

  private hasTimeForRetries(): boolean {
    return this.deps.now().getTime() - this.startedAt < OPTIONAL_WORK_DEADLINE_MS;
  }

  private async stage<Result>(stage: Stage, work: () => Promise<Result>): Promise<Result> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof InvestigationError) {
        throw error;
      }
      const message =
        error instanceof DraftError ? "The draft didn't hold together. Try again." : `This step failed: ${messageOf(error)}`;
      throw new InvestigationError(stage, message, { cause: error });
    }
  }

  private announce(stage: Stage, message: string): void {
    this.emit({ type: "stage", stage, message });
  }

  private progress(stage: Stage, message: string): void {
    this.emit({ type: "progress", stage, message });
  }
}
