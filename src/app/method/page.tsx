import type { Metadata } from "next";
import { EvaluationTable } from "@/components/evaluation-table";
import { RubricTable } from "@/components/rubric-table";
import { evaluationSchema } from "@/investigation/evaluation";
import results from "../../../content/evaluation.json";

export const metadata: Metadata = { title: "How it works · OAuth Runway" };

const STEPS = [
  ["Identify", "I match what you typed to my library or to Composio's toolkit catalog, or read the domain from a link."],
  ["Search", "The agent asks about ten questions on the web, including what happens before approval and what changed recently."],
  ["Read", "It reads up to ten pages, mostly the provider's own docs. When search is unavailable it starts from known pages and the site's own documentation index."],
  ["Pull out facts", "From each page it takes facts, each with a short quote copied from that page."],
  ["Check quotes", "Plain code looks for every quote on its page. A fact whose quote isn't there is thrown away."],
  ["Write", "A guide is written only from the facts that passed, and every item points back to them."],
  ["Rate", "Fixed rules turn the approval facts into a difficulty. The model never picks it."],
  ["Share", "The guide gets its own link, and you can copy it as Markdown or print it."],
] as const;

function Heading({ children }: { children: string }) {
  return <h2 className="mt-10 text-xl font-semibold">{children}</h2>;
}

export default function MethodPage() {
  const evaluation = evaluationSchema.parse(results);
  return (
    <main className="mx-auto max-w-[820px] px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">How a guide is made</h1>
      <p className="mt-3 text-muted">
        Search, page reading, the model and the app catalog all run on the Composio API.
      </p>
      <ol className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
        {STEPS.map(([title, text], index) => (
          <li key={title} className="grid gap-1 p-4 sm:grid-cols-[11rem_1fr]">
            <span className="font-semibold">
              {index + 1}. {title}
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ol>

      <Heading>Reviewed guides and agent drafts</Heading>
      <p className="mt-3">
        I checked sixteen guides by hand against the provider&apos;s pages and corrected what the agent got wrong. The others
        are agent drafts and say so at the top. A draft&apos;s quotes are checked by code, but I haven&apos;t judged whether
        it picked the right path.
      </p>

      <Heading>Difficulty</Heading>
      <p className="mt-3 mb-4">
        Each guide adds up points from a few facts about approval. You can check any rating by hand with this table, and
        every guide lists the lines that counted.
      </p>
      <RubricTable />

      <Heading>Time</Heading>
      <p className="mt-3">
        I keep three things apart. Your hands-on time is the sum of the checklist steps, estimated for an experienced
        developer. The wait is what the provider itself says about review, in business days, and it reads &ldquo;Not
        published&rdquo; when they say nothing. Milestones are things you need before you can even submit, like a number of
        active installs.
      </p>

      <Heading>How I checked the agent</Heading>
      <div className="mt-3">
        {evaluation.apps.length === 0 ? (
          <p>The comparison hasn&apos;t been run yet.</p>
        ) : (
          <>
            <p className="mb-3">
              I ran the live agent again on the reviewed apps without letting it see my guides, and compared the answers. It
              did start with a head start on these sixteen: for each I had listed a few official pages it could open, which
              it doesn&apos;t get for most other apps.
              The table shows my answer, and the agent&apos;s where it differs.
            </p>
            <EvaluationTable evaluation={evaluation} />
            <p className="mt-4">
              Half of the provider review misses are between &ldquo;no review&rdquo; and &ldquo;review only to be
              listed&rdquo;, and users can connect without a review in both. The costly ones are elsewhere. On Gmail the
              agent didn&apos;t pick up the yearly security assessment and rated it Moderate. On Xero it missed the
              connection limits and said Easy.
            </p>
            <p className="mt-3">
              Admin approval was its weakest answer. Provider pages rarely say how often a customer&apos;s admin has to step
              in, and the agent guesses differently from me. My reviewed guides also started as agent drafts, and I added
              the quotes it had missed.
            </p>
          </>
        )}
      </div>

      <Heading>Limits</Heading>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>The agent only knows what its searches turn up. If an important page doesn&apos;t surface, the guide misses it.</li>
        <li>Providers change rules often. Each guide shows the date its sources were read.</li>
        <li>Hands-on time is an estimate, not a measurement.</li>
        <li>Live runs are limited to a few per hour for each visitor, and they draw on a free Composio plan.</li>
        <li>A name without a website is harder to research when web search is unavailable.</li>
      </ul>
    </main>
  );
}
