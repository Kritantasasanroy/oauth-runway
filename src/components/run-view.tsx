"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { refusalMessage, runEventSchema, STAGES, takeLines, type RunEvent, type Stage } from "@/investigation/events";

const STAGE_LABELS: Record<Stage, string> = {
  identify: "Identify the app",
  search: "Search for official docs",
  read: "Read the pages",
  extract: "Pull out facts with quotes",
  verify: "Check every quote",
  draft: "Write the guide",
  rate: "Rate the difficulty",
  save: "Save and share",
};

async function followRun(query: string, force: boolean, signal: AbortSignal, onEvent: (event: RunEvent) => void) {
  const response = await fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ query, force }),
    signal,
  });
  if (!response.ok || response.body === null) {
    onEvent({ type: "failed", stage: "identify", message: refusalMessage(await response.text(), response.status) });
    return;
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffered = "";
  let ended = false;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    const { lines, rest } = takeLines(buffered + chunk.value);
    buffered = rest;
    for (const line of lines) {
      const event = runEventSchema.parse(JSON.parse(line));
      ended ||= event.type === "done" || event.type === "failed";
      onEvent(event);
    }
  }
  if (!ended) {
    onEvent({ type: "failed", stage: "identify", message: "The run stopped before finishing. Please try again." });
  }
}

function useRun(query: string, force: boolean) {
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [seconds, setSeconds] = useState(0);
  const finished = events.some((event) => event.type === "done" || event.type === "failed");

  useEffect(() => {
    const controller = new AbortController();
    const collect = (event: RunEvent) => setEvents((current) => [...current, event]);
    followRun(query, force, controller.signal, collect).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        const reason = error instanceof Error ? error.message : "the connection dropped";
        collect({ type: "failed", stage: "identify", message: `The run was interrupted: ${reason}` });
      }
    });
    return () => {
      controller.abort();
      setEvents([]);
    };
  }, [query, force]);

  useEffect(() => {
    if (finished) {
      return;
    }
    const timer = window.setInterval(() => setSeconds((current) => current + 1), 1000);
    return () => window.clearInterval(timer);
  }, [finished]);

  return { events, seconds };
}

export function RunView({ query, force }: { query: string; force: boolean }) {
  const router = useRouter();
  const { events, seconds } = useRun(query, force);
  const done = events.find((event) => event.type === "done");
  const failed = events.find((event) => event.type === "failed");
  const reached = events.flatMap((event) => (event.type === "stage" ? [event.stage] : []));
  const current = reached.at(-1);
  const log = events.flatMap((event) => (event.type === "progress" ? [event.message] : []));

  useEffect(() => {
    if (done?.type === "done") {
      router.push(`/apps/${done.slug}`);
    }
  }, [done, router]);

  function state(stage: Stage): string {
    if (done) {
      return "done";
    }
    if (stage === current) {
      return failed ? "failed" : "running";
    }
    return reached.includes(stage) ? "done" : "waiting";
  }

  return (
    <div className="mt-8">
      <p className="text-sm text-muted tabular-nums">{seconds}s</p>
      <ol className="mt-3 divide-y divide-line rounded-lg border border-line bg-surface">
        {STAGES.map((stage) => (
          <li key={stage} className="flex justify-between gap-4 px-4 py-3">
            <span className={state(stage) === "waiting" ? "text-muted" : "font-medium"}>{STAGE_LABELS[stage]}</span>
            <span className="text-sm text-muted">{state(stage)}</span>
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        {current ? STAGE_LABELS[current] : "Starting"}
      </p>
      {failed?.type === "failed" && (
        <div role="alert" className="mt-5 rounded-lg border border-[#FECDD3] bg-[#FFF1F2] p-4">
          <p>{failed.message}</p>
          <p className="mt-3 flex gap-4 text-sm">
            <button type="button" onClick={() => window.location.reload()} className="text-accent underline">
              Try again
            </button>
            <Link href="/#library" className="text-accent underline">
              Browse the library
            </Link>
          </p>
        </div>
      )}
      <ul className="mt-5 max-h-64 overflow-y-auto font-mono text-xs text-muted">
        {log.map((line, index) => (
          <li key={index} className="break-all">
            {line}
          </li>
        ))}
      </ul>
    </div>
  );
}
