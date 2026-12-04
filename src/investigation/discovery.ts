import type { SearchHit } from "@/composio/gateway";
import { registrableDomain } from "@/domain/app";
import type { Subject } from "./subject";

const DOC_HOST_PREFIXES = ["", "developers.", "developer.", "docs."];
const INDEX_PATHS = ["/llms.txt", "/docs/llms.txt", "/sitemap.xml", "/", "/docs", "/developers"];
const LINK = /\[([^\]\n]{1,160})\]\((https:\/\/[^\s)]+)\)/g;
const SITEMAP_ENTRY = /<loc>\s*(https:\/\/[^<\s]+)\s*<\/loc>/g;
const ASSET = /\.(png|jpe?g|svg|gif|css|js|zip|xml)([?#]|$)/i;
const TOPICS = [
  /oauth|authentication|authorization/,
  /review|verification|verify/,
  /marketplace|publish|listing/,
  /scopes?\b|permissions?/,
  /limits?\b|quota/,
  /partner|approval|go-live|production/,
  /(create|register).{0,12}app|getting.?started/,
];
const DOCUMENTATION = /\/\/(developers?|docs)\.|\/(docs|developers?|api|reference)(\/|$)/;
const DOCUMENTATION_SCORE = 2;
const MAX_DISCOVERED = 12;

function onSite(url: string, domains: readonly string[]): boolean {
  return URL.canParse(url) && !ASSET.test(url) && domains.includes(registrableDomain(new URL(url).hostname));
}

export function indexAddresses(subject: Pick<Subject, "docDomains">): string[] {
  return subject.docDomains
    .slice(0, 2)
    .flatMap((domain) => DOC_HOST_PREFIXES.flatMap((prefix) => INDEX_PATHS.map((path) => `https://${prefix}${domain}${path}`)));
}

export function seedHits(urls: readonly string[]): SearchHit[] {
  return urls.map((url) => ({ url, title: "", snippet: "" }));
}

function linksIn(index: string): SearchHit[] {
  const linked = [...index.matchAll(LINK)].map(([, title = "", url = ""]) => ({ url, title, snippet: "" }));
  const listed = [...index.matchAll(SITEMAP_ENTRY)].map(([, url = ""]) => ({ url, title: "", snippet: "" }));
  return [...linked, ...listed];
}

export function relevantLinks(indexes: readonly string[], domains: readonly string[]): SearchHit[] {
  const scored = new Map<string, { hit: SearchHit; score: number }>();
  for (const hit of indexes.flatMap(linksIn).filter((link) => onSite(link.url, domains))) {
    const words = `${hit.title} ${hit.url}`.toLowerCase();
    const topics = TOPICS.filter((topic) => topic.test(words)).length;
    if (topics > 0 && !scored.has(hit.url)) {
      scored.set(hit.url, { hit, score: topics + (DOCUMENTATION.test(hit.url) ? DOCUMENTATION_SCORE : 0) });
    }
  }
  return [...scored.values()]
    .sort((first, second) => second.score - first.score)
    .slice(0, MAX_DISCOVERED)
    .map((entry) => entry.hit);
}
