import { ADMIN_RULES, GATE_RULES } from "@/domain/approval";
import { Guide } from "@/domain/guide";
import type { GuideRecord } from "@/guides/schema";
import { Citations } from "./citations";
import { DifficultyPill } from "./difficulty-pill";

function Figure({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
      {children && <dd className="mt-1 text-sm text-muted">{children}</dd>}
    </div>
  );
}

export function Verdict({ record }: { record: GuideRecord }) {
  const guide = new Guide(record);
  const rating = guide.rating();
  const { approval, provider } = record;
  const start = guide.firstLink();
  return (
    <section aria-label="Verdict" className="mt-6 rounded-lg border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-3">
        <DifficultyPill band={rating?.band ?? null} label={guide.difficultyLabel()} large />
        {rating !== null && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted">Why this rating?</summary>
            <ul className="mt-2 list-disc pl-5">
              {rating.reasons.map((reason) => (
                <li key={reason.label}>
                  {reason.label} (+{reason.points})
                </li>
              ))}
              {rating.reasons.length === 0 && <li>Nothing about this app adds difficulty.</li>}
            </ul>
          </details>
        )}
      </div>
      {rating !== null && (
        <>
          <dl className="mt-5 grid gap-5 sm:grid-cols-3">
            <Figure label="Your time" value={guide.effort().format()}>
              hands-on, for an experienced developer
            </Figure>
            <Figure label="Waiting for review" value={guide.approval().wait.format()}>
              {approval.wait.note} <Citations record={record} facts={approval.wait.facts} scope="wait" />
            </Figure>
            <Figure label="Before you can submit" value={approval.milestones.length === 0 ? "Nothing" : "Milestones"}>
              {approval.milestones.map((item) => item.text).join("; ")}
            </Figure>
          </dl>
          <dl className="mt-5 grid gap-3 border-t border-line pt-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{provider}&apos;s review</dt>
              <dd className="font-medium">
                {GATE_RULES[approval.gate].label} <Citations record={record} facts={approval.gateFacts} scope="gate" />
              </dd>
            </div>
            <div>
              <dt className="text-muted">Each customer&apos;s admin</dt>
              <dd className="font-medium">
                {ADMIN_RULES[approval.admin].label} <Citations record={record} facts={approval.adminFacts} scope="admin" />
              </dd>
            </div>
          </dl>
        </>
      )}
      <p className="mt-5">{record.summary}</p>
      {record.assumes && <p className="mt-2 text-sm text-muted">Path covered: {guide.assumedPath()}</p>}
      {start !== null && (
        <a
          href={start}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-block rounded-lg bg-accent px-5 py-2.5 font-medium text-white hover:bg-accent-strong print:hidden"
        >
          Start here
        </a>
      )}
    </section>
  );
}
