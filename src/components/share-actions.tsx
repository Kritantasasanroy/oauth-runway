"use client";

import Link from "next/link";
import { useState } from "react";

const BUTTON = "rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:border-muted";

export function ShareActions({ markdown, recheckHref }: { markdown: string; recheckHref: string | null }) {
  const [notice, setNotice] = useState("");

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch (error) {
      setNotice(`Copying failed: ${error instanceof Error ? error.message : "the browser refused"}`);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <button type="button" className={BUTTON} onClick={() => copy(window.location.href, "Link copied")}>
        Copy link
      </button>
      <button type="button" className={BUTTON} onClick={() => copy(markdown, "Markdown copied")}>
        Copy as Markdown
      </button>
      <button type="button" className={BUTTON} onClick={() => window.print()}>
        Print
      </button>
      {recheckHref !== null && (
        <Link href={recheckHref} className={BUTTON} prefetch={false}>
          Check again now
        </Link>
      )}
      <span className="text-sm text-muted" aria-live="polite">
        {notice}
      </span>
    </div>
  );
}
