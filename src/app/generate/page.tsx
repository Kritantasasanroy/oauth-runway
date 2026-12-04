import type { Metadata } from "next";
import { RunView } from "@/components/run-view";

export const metadata: Metadata = { title: "Research an app · OAuth Runway" };

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function GeneratePage({ searchParams }: PageProps<"/generate">) {
  const params = await searchParams;
  const query = first(params.q).trim();
  const force = first(params.force) === "1";
  return (
    <main className="mx-auto max-w-[720px] px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">{query ? `Researching ${query}` : "Research an app"}</h1>
      <p className="mt-3 text-muted">
        This usually takes about a minute. The agent searches the web, reads the provider&apos;s own docs, pulls out facts
        with exact quotes, checks every quote against its page, and then writes the guide.
      </p>
      <form action="/generate" className="mt-6 flex gap-2">
        <input
          name="q"
          defaultValue={query}
          maxLength={200}
          aria-label="App name or website"
          placeholder="App name or website"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-4 py-2.5"
        />
        <button type="submit" className="rounded-lg bg-accent px-5 py-2.5 font-medium text-white hover:bg-accent-strong">
          Research
        </button>
      </form>
      {query && <RunView key={`${query}|${force}`} query={query} force={force} />}
    </main>
  );
}
