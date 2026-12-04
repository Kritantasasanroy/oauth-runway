import type { GuideRecord } from "@/guides/schema";
import { Citations } from "./citations";

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="mt-10">
      <h2 id={`${id}-heading`} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function ClaimList({ record, items, scope }: { record: GuideRecord; items: GuideRecord["beforeApproval"]; scope: string }) {
  return (
    <ul className="list-disc space-y-2 pl-5">
      {items.map((item, index) => (
        <li key={item.text}>
          {item.text} <Citations record={record} facts={item.facts} scope={`${scope}-${index}`} />
        </li>
      ))}
    </ul>
  );
}

export function BeforeApproval({ record }: { record: GuideRecord }) {
  if (record.beforeApproval.length === 0) {
    return null;
  }
  return (
    <Section id="before-approval" title="What works before approval">
      <ClaimList record={record} items={record.beforeApproval} scope="before" />
    </Section>
  );
}

export function AfterChecklist({ record }: { record: GuideRecord }) {
  return (
    <>
      {record.reviewNeeds.length > 0 && (
        <Section id="review" title="What the review asks for">
          <ClaimList record={record} items={record.reviewNeeds} scope="review" />
        </Section>
      )}
      {record.blockers.length > 0 && (
        <Section id="stuck" title="If you get stuck">
          <ul className="space-y-3">
            {record.blockers.map((blocker, index) => (
              <li key={blocker.title} className="rounded-lg border border-line bg-surface p-4">
                <h3 className="font-semibold">{blocker.title}</h3>
                <p className="mt-2 text-sm">
                  <span className="text-muted">You&apos;ll see: </span>
                  {blocker.symptom}
                </p>
                <p className="mt-1 text-sm">
                  <span className="text-muted">What to do: </span>
                  {blocker.fix} <Citations record={record} facts={blocker.facts} scope={`blocker-${index}`} />
                </p>
                {blocker.contact !== null && (
                  <a href={blocker.contact} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-accent underline">
                    Where to ask
                  </a>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {record.paths.length > 0 && (
        <Section id="paths" title="Other paths">
          <ul className="divide-y divide-line rounded-lg border border-line bg-surface">
            {record.paths.map((path, index) => (
              <li key={path.label} className="grid gap-1 p-4 text-sm sm:grid-cols-[10rem_1fr]">
                <h3 className="font-semibold">{path.label}</h3>
                <div>
                  <p>{path.when}</p>
                  <p className="mt-1 text-muted">
                    {path.difference} <Citations record={record} facts={path.facts} scope={`path-${index}`} />
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

export function ContactsAndSources({ record }: { record: GuideRecord }) {
  return (
    <>
      {record.contacts.length > 0 && (
        <Section id="contacts" title="Contacts">
          <ul className="space-y-1">
            {record.contacts.map((contact) => (
              <li key={contact.url + contact.label}>
                <a href={contact.url} target="_blank" rel="noreferrer" className="text-accent underline">
                  {contact.label}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Section id="sources" title="Sources">
        <ol className="list-decimal space-y-3 pl-5 text-sm">
          {record.sources.map((source) => (
            <li key={source.id}>
              <a href={source.url} target="_blank" rel="noreferrer" className="break-words text-accent underline">
                {source.title}
              </a>
              <span className="ml-2 text-muted">
                {new URL(source.url).hostname}
                {source.official ? " · official" : ""}
              </span>
              <details className="mt-1">
                <summary className="cursor-pointer text-muted print:hidden">Show quotes</summary>
                <ul className="mt-2 space-y-2 border-l border-line pl-3">
                  {record.facts
                    .filter((fact) => fact.sourceId === source.id)
                    .map((fact) => (
                      <li key={fact.id}>
                        <p>{fact.text}</p>
                        <p className="text-muted">“{fact.quote}”</p>
                      </li>
                    ))}
                </ul>
              </details>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
