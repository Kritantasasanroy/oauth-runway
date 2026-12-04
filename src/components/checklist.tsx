"use client";

import { useSyncExternalStore } from "react";
import { PHASE_LABELS } from "@/domain/guide";
import { MinuteRange } from "@/domain/ranges";
import type { GuideRecord } from "@/guides/schema";
import { Citations } from "./citations";

const CHANGED = "runway-progress";

function subscribe(notify: () => void): () => void {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGED, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(CHANGED, notify);
  };
}

function useSavedSteps(key: string): [ReadonlySet<string>, (steps: string[]) => void] {
  const saved = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key) ?? "",
    () => "",
  );
  const save = (steps: string[]) => {
    window.localStorage.setItem(key, steps.join(","));
    window.dispatchEvent(new Event(CHANGED));
  };
  return [new Set(saved.split(",").filter(Boolean)), save];
}

export function Checklist({ record }: { record: GuideRecord }) {
  const [done, save] = useSavedSteps(`runway:${record.slug}:v1`);
  const steps = record.phases.flatMap((phase) => phase.steps);
  const completed = steps.filter((step) => done.has(step.id)).length;
  const next = steps.find((step) => !done.has(step.id))?.id;
  const toggle = (id: string) => save(done.has(id) ? [...done].filter((step) => step !== id) : [...done, id]);

  return (
    <section id="checklist" aria-labelledby="checklist-heading" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="checklist-heading" className="text-xl font-semibold">
          Your checklist
        </h2>
        <p className="text-sm text-muted print:hidden" aria-live="polite">
          {completed} of {steps.length} done
          {completed > 0 && (
            <button type="button" onClick={() => save([])} className="ml-3 text-accent underline">
              Reset
            </button>
          )}
        </p>
      </div>
      {record.phases.map((phase) => (
        <div key={phase.phase} className="mt-5">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{PHASE_LABELS[phase.phase]}</h3>
          <ol className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
            {phase.steps.map((step) => (
              <li key={step.id} className={`flex gap-3 p-4 ${step.id === next ? "border-l-4 border-l-accent" : ""}`}>
                <input
                  id={`step-${step.id}`}
                  type="checkbox"
                  checked={done.has(step.id)}
                  onChange={() => toggle(step.id)}
                  className="mt-1 size-4 accent-accent"
                />
                <div className="min-w-0">
                  <label htmlFor={`step-${step.id}`} className={`font-medium ${done.has(step.id) ? "text-muted line-through" : ""}`}>
                    {step.title}
                  </label>
                  {step.id === next && (
                    <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs text-white print:hidden">Next</span>
                  )}
                  <p className="mt-1 text-sm">{step.detail}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span className="tabular-nums">{new MinuteRange(step.minutes.min, step.minutes.max).format()}</span>
                    {step.link !== null && (
                      <a href={step.link} target="_blank" rel="noreferrer" className="text-accent underline">
                        Open
                      </a>
                    )}
                    <Citations record={record} facts={step.facts} scope={step.id} />
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
