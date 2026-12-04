import Link from "next/link";
import { LibraryBrowser } from "@/components/library-browser";
import { Lookup } from "@/components/lookup";
import { cardOf, reviewedFirst } from "@/domain/card";
import { Library } from "@/domain/library";
import { libraryGuides } from "@/guides/store";

const EXAMPLES = [
  { href: "/apps/gmail", label: "Gmail" },
  { href: "/apps/slack", label: "Slack" },
  { href: "/apps/hubspot", label: "HubSpot" },
  { href: "/apps/notion", label: "Notion" },
  { href: "/generate?q=Strava", label: "Strava (not in the library)" },
];

export default async function HomePage() {
  const store = libraryGuides();
  const records = await Promise.all(Library.fromContent().apps.map((app) => store.get(app.entry.slug)));
  const cards = reviewedFirst(records.filter((record) => record !== null).map(cardOf));
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">How long until your OAuth app is approved?</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Look up an app to see the steps, your hands-on time, the wait for review, and what to do when you get stuck.
      </p>
      <div className="mt-6">
        <Lookup cards={cards} />
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
          Try:
          {EXAMPLES.map((example) => (
            <Link key={example.href} href={example.href} className="text-accent underline">
              {example.label}
            </Link>
          ))}
        </p>
        <p className="mt-2 text-sm text-muted">
          Not in the library? Type it anyway. The agent researches it live, usually in about a minute.
        </p>
      </div>
      <LibraryBrowser cards={cards} />
    </main>
  );
}
