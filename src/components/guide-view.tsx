import Link from "next/link";
import { logoUrl } from "@/domain/card";
import { readableDate } from "@/domain/dates";
import { Guide } from "@/domain/guide";
import type { GuideRecord } from "@/guides/schema";
import { AppLogo } from "./app-logo";
import { Checklist } from "./checklist";
import { ComposioPanel } from "./composio-panel";
import { AfterChecklist, BeforeApproval, ContactsAndSources } from "./guide-sections";
import { ShareActions } from "./share-actions";
import { Verdict } from "./verdict";

const CONTENTS = [
  { id: "before-approval", label: "Before approval" },
  { id: "checklist", label: "Checklist" },
  { id: "review", label: "What review asks for" },
  { id: "stuck", label: "If you get stuck" },
  { id: "paths", label: "Other paths" },
  { id: "composio", label: "With Composio" },
  { id: "sources", label: "Sources" },
];

function DraftNotice({ record }: { record: GuideRecord }) {
  if (record.status === "reviewed") {
    return null;
  }
  return (
    <p className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3 text-sm">
      This guide was written by the agent on {readableDate(record.checkedOn)} from the sources below, and I haven&apos;t
      reviewed it yet. Every claim links to a quote that was checked against its source.
      {record.confidence === "low" && " Few official sources were found for this app, so treat the steps as a starting point."}
    </p>
  );
}

export function GuideView({ record, url }: { record: GuideRecord; url: string }) {
  const status = record.status === "reviewed" ? "Reviewed on" : "Agent draft from";
  const present: Record<string, boolean> = {
    "before-approval": record.beforeApproval.length > 0,
    review: record.reviewNeeds.length > 0,
    stuck: record.blockers.length > 0,
    paths: record.paths.length > 0,
    checklist: record.phases.length > 0,
  };
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted print:hidden">
        <Link href="/#library" className="underline">
          Library
        </Link>{" "}
        / {record.name}
      </nav>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <AppLogo logo={logoUrl(record.composioToolkit)} name={record.name} size={44} />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{record.name}: OAuth setup and approval</h1>
            <p className="text-sm text-muted">
              {record.category ? `${record.category} · ` : ""}
              {status} {readableDate(record.checkedOn)}
            </p>
          </div>
        </div>
        <ShareActions
          markdown={new Guide(record).toMarkdown(url)}
          recheckHref={record.status === "reviewed" ? null : `/generate?q=${encodeURIComponent(record.name)}&force=1`}
        />
      </div>
      <DraftNotice record={record} />
      <div className="lg:grid lg:grid-cols-[minmax(0,720px)_1fr] lg:gap-10">
        <article>
          <Verdict record={record} />
          <BeforeApproval record={record} />
          {record.phases.length > 0 && <Checklist record={record} />}
          <AfterChecklist record={record} />
          <ComposioPanel record={record} />
          <ContactsAndSources record={record} />
        </article>
        <aside className="hidden lg:block print:hidden">
          <nav aria-label="On this page" className="sticky top-6 mt-6 text-sm">
            <p className="font-semibold">On this page</p>
            <ul className="mt-2 space-y-1.5 text-muted">
              {CONTENTS.filter((entry) => present[entry.id] ?? true).map((entry) => (
                <li key={entry.id}>
                  <a href={`#${entry.id}`} className="hover:text-ink">
                    {entry.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>
    </main>
  );
}
