import type { GuideRecord } from "@/guides/schema";

export function Citations({ record, facts, scope }: { record: GuideRecord; facts: string[]; scope: string }) {
  const cited = record.facts.filter((fact) => facts.includes(fact.id));
  const sources = record.sources
    .map((source, index) => ({ source, number: index + 1, quotes: cited.filter((fact) => fact.sourceId === source.id) }))
    .filter((entry) => entry.quotes.length > 0);
  return (
    <span className="inline-flex flex-wrap gap-1 print:hidden">
      {sources.map(({ source, number, quotes }) => {
        const id = `quote-${scope}-${source.id}`;
        return (
          <span key={source.id}>
            <button type="button" popoverTarget={id} className="rounded border border-line px-1 text-xs font-normal text-muted">
              <span className="sr-only">Show the quotes from source </span>
              {number}
            </button>
            <span id={id} popover="auto" className="m-auto max-w-md rounded-lg border border-line bg-surface p-4 text-sm font-normal text-ink">
              {quotes.map((fact) => (
                <span key={fact.id} className="mb-2 block">
                  “{fact.quote}”
                </span>
              ))}
              <a href={source.url} target="_blank" rel="noreferrer" className="block text-accent underline">
                {source.title}
              </a>
            </span>
          </span>
        );
      })}
    </span>
  );
}
