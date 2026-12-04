import { z } from "zod";
import { FACT_TOPICS } from "@/domain/guide";
import type { GuideRecord } from "@/guides/schema";
import { cleanText, type PageSet } from "./pages";
import { parseModelJson } from "./model-json";

const MIN_QUOTE_WORDS = 6;
const REFUSALS_FOR_NO_OAUTH = 2;
const PASSAGE_CHARS = 200;

const extractionSchema = z.object({
  relevant: z.boolean(),
  oauth_offered: z.enum(["yes", "no", "unclear"]).catch("unclear"),
  facts: z.array(z.object({ topic: z.enum(FACT_TOPICS).catch("other"), fact: z.string(), quote: z.string() })),
});

export type Extraction = z.infer<typeof extractionSchema>;

export type Fact = GuideRecord["facts"][number];
export type Source = GuideRecord["sources"][number];

export function parseExtraction(content: string): Extraction {
  return extractionSchema.parse(parseModelJson(content));
}

function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\]\([^)\s]*\)|\(https?:\/\/[^)]*\)/g, "")
    .replace(/[*_`#>[\]]/g, "")
    .replace(/\s+/g, " ")
    .replace(/ (?=[.,;:!?](?: |$))/g, "")
    .trim()
    .toLowerCase();
}

export function quoteAppears(quote: string, pageText: string): boolean {
  const wanted = normalize(quote);
  if (wanted.split(" ").length < MIN_QUOTE_WORDS) {
    return false;
  }
  return [cleanText(pageText, "normal"), pageText].some((text) => normalize(text).includes(wanted));
}

export function nearestPassage(quote: string, pageText: string): string | null {
  const words = normalize(quote).split(" ");
  const text = normalize(cleanText(pageText, "normal"));
  for (let length = words.length - 1; length >= 3; length -= 1) {
    const at = text.indexOf(words.slice(0, length).join(" "));
    if (at >= 0) {
      return text.slice(at, at + PASSAGE_CHARS);
    }
  }
  return null;
}

export class FactSheet {
  private constructor(
    readonly facts: Fact[],
    readonly sources: Source[],
    readonly quoted: number,
    readonly offersNoOAuth: boolean,
  ) {}

  static verify(pages: PageSet, extractions: ReadonlyMap<string, Extraction>): FactSheet {
    const facts: Fact[] = [];
    const seen = new Set<string>();
    let quoted = 0;
    for (const page of pages.pages) {
      const extraction = extractions.get(page.sourceId);
      for (const claim of extraction?.relevant ? extraction.facts : []) {
        quoted += 1;
        if (!seen.has(claim.fact) && quoteAppears(claim.quote, page.raw)) {
          seen.add(claim.fact);
          facts.push({
            id: `F${facts.length + 1}`,
            sourceId: page.sourceId,
            topic: claim.topic,
            text: claim.fact,
            quote: claim.quote,
            verified: true,
          });
        }
      }
    }
    const sources = pages.pages.map((page) => ({
      id: page.sourceId,
      url: page.url,
      title: page.title || new URL(page.url).hostname,
      official: page.official,
    }));
    const answers = [...extractions.values()].map((extraction) => extraction.oauth_offered);
    const offersNoOAuth = !answers.includes("yes") && answers.filter((answer) => answer === "no").length >= REFUSALS_FOR_NO_OAUTH;
    return new FactSheet(facts, sources, quoted, offersNoOAuth);
  }
}
