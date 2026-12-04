import { registrableDomain } from "@/domain/app";
import type { SearchHit } from "@/composio/gateway";

const DROPPED_PARAMS = new Set(["hl", "sjid", "authuser", "_ad", "_camp", "_tk", "fallback", "language", "view", "format"]);
const DOC_PATH = /(docs|developer|developers|dev|api|help|support|guide|guides|reference|changelog|partners|marketplace|review|oauth|auth)/i;
const OFFICIAL_SCORE = 10;
const DOC_PATH_SCORE = 3;
const OFFICIAL_PICKS = 8;
const THIRD_PARTY_PICKS = 2;
const ENOUGH_OFFICIAL = 6;
const MIN_PAGE_CHARS = 400;
const MAX_PAGE_CHARS = 40_000;

export interface Candidate {
  url: string;
  title: string;
  official: boolean;
}

export type CleanLevel = "normal" | "strict";

export function canonicalUrl(address: string): string {
  const url = new URL(address);
  url.hash = "";
  for (const name of [...url.searchParams.keys()]) {
    if (name.startsWith("utm_") || DROPPED_PARAMS.has(name)) {
      url.searchParams.delete(name);
    }
  }
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  return url.toString();
}

function pageKey(url: string): string {
  const { host, pathname } = new URL(url);
  return `${host}${pathname.replace(/\.md$/, "")}`;
}

function isOnDomain(url: string, domains: readonly string[]): boolean {
  const host = new URL(url).hostname;
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

function compact(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function mentionsApp(hit: SearchHit, appName: string): boolean {
  const wanted = compact(appName);
  return compact(hit.title).includes(wanted) || compact(hit.url).includes(wanted);
}

export function inferOfficialDomains(hits: readonly SearchHit[], appName: string): string[] {
  const counts = new Map<string, number>();
  for (const hit of hits.filter((candidate) => mentionsApp(candidate, appName))) {
    const domain = registrableDomain(new URL(hit.url).hostname);
    counts.set(domain, (counts.get(domain) ?? 0) + 1);
  }
  const ranked = [...counts.keys()].sort((first, second) => (counts.get(second) ?? 0) - (counts.get(first) ?? 0));
  const named = ranked.filter((domain) => compact(domain).startsWith(compact(appName)));
  return (named.length > 0 ? named : ranked).slice(0, 1);
}

export function rankCandidates(resultsPerQuery: readonly SearchHit[][], officialDomains: readonly string[]): Candidate[] {
  const found = new Map<string, { candidate: Candidate; queries: Set<number> }>();
  resultsPerQuery.forEach((hits, queryIndex) => {
    for (const hit of hits) {
      const url = canonicalUrl(hit.url);
      const entry = found.get(pageKey(url)) ?? {
        candidate: { url, title: hit.title, official: isOnDomain(url, officialDomains) },
        queries: new Set<number>(),
      };
      entry.queries.add(queryIndex);
      found.set(pageKey(url), entry);
    }
  });
  const ranked = [...found.values()]
    .map(({ candidate, queries }) => ({
      candidate,
      score:
        (candidate.official ? OFFICIAL_SCORE : 0) +
        (DOC_PATH.test(new URL(candidate.url).pathname) ? DOC_PATH_SCORE : 0) +
        queries.size -
        1,
    }))
    .sort((first, second) => second.score - first.score)
    .map((entry) => entry.candidate);
  const official = ranked.filter((candidate) => candidate.official).slice(0, OFFICIAL_PICKS);
  const others = ranked.filter((candidate) => !candidate.official).slice(0, THIRD_PARTY_PICKS);
  return official.length < ENOUGH_OFFICIAL ? [...official, ...others] : official;
}

export function cleanText(raw: string, level: CleanLevel): string {
  const normal = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/<[^>]{0,200}>/g, " ");
  const filtered =
    level === "normal"
      ? normal
      : normal
          .replace(/`[^`]*`/g, " ")
          .replace(/https?:\/\/\S+/g, " ")
          .replace(/[{}[\]<>$;|\\]/g, " ");
  return filtered.replace(/[ \t]+/g, " ");
}

export interface Page {
  sourceId: string;
  url: string;
  title: string;
  official: boolean;
  raw: string;
}

export class PageSet {
  private constructor(readonly pages: readonly Page[]) {}

  static of(contents: ReadonlyArray<{ candidate: Candidate; content: string }>): PageSet {
    return new PageSet(
      contents
        .filter(({ content }) => content.length >= MIN_PAGE_CHARS)
        .map(({ candidate, content }, index) => ({
          sourceId: `S${index + 1}`,
          ...candidate,
          raw: content.slice(0, MAX_PAGE_CHARS),
        })),
    );
  }

  get size(): number {
    return this.pages.length;
  }

  bySourceId(sourceId: string): Page | null {
    return this.pages.find((page) => page.sourceId === sourceId) ?? null;
  }
}
