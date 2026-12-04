import { registrableDomain } from "@/domain/app";
import { guideRecordSchema, type GuideRecord } from "@/guides/schema";
import { nearestPassage, quoteAppears, type Fact } from "./facts";

export interface NewFact {
  url: string;
  topic: Fact["topic"];
  quote: string;
  text: string;
}

export interface MissingQuote {
  fact: Fact;
  url: string;
  reason: string;
}

export class QuoteNotFoundError extends Error {
  override name = "QuoteNotFoundError";
}

export function addFact(record: GuideRecord, claim: NewFact, pageText: string, docDomains: readonly string[]): GuideRecord {
  if (!quoteAppears(claim.quote, pageText)) {
    const passage = nearestPassage(claim.quote, pageText);
    throw new QuoteNotFoundError(`The quote is not on ${claim.url}.${passage === null ? "" : ` Closest passage: ${passage}`}`);
  }
  const known = record.sources.find((source) => source.url === claim.url);
  const source = known ?? {
    id: `S${highest(record.sources) + 1}`,
    url: claim.url,
    title: new URL(claim.url).hostname + new URL(claim.url).pathname,
    official: docDomains.includes(registrableDomain(new URL(claim.url).hostname)),
  };
  const fact: Fact = {
    id: `F${highest(record.facts) + 1}`,
    sourceId: source.id,
    topic: claim.topic,
    text: claim.text,
    quote: claim.quote,
    verified: true,
  };
  return guideRecordSchema.parse({
    ...record,
    sources: known === undefined ? [...record.sources, source] : record.sources,
    facts: [...record.facts, fact],
  });
}

function highest(items: ReadonlyArray<{ id: string }>): number {
  return Math.max(0, ...items.map((item) => Number(item.id.slice(1))));
}

export async function missingQuotes(
  record: GuideRecord,
  read: (url: string) => Promise<string>,
): Promise<MissingQuote[]> {
  const missing: MissingQuote[] = [];
  for (const source of record.sources) {
    const facts = record.facts.filter((fact) => fact.sourceId === source.id);
    let page: string;
    try {
      page = await read(source.url);
    } catch (error) {
      const reason = `the page could not be read: ${error instanceof Error ? error.message : String(error)}`;
      missing.push(...facts.map((fact) => ({ fact, url: source.url, reason })));
      continue;
    }
    missing.push(
      ...facts
        .filter((fact) => !quoteAppears(fact.quote, page))
        .map((fact) => ({ fact, url: source.url, reason: "the quote is no longer on the page" })),
    );
  }
  return missing;
}
