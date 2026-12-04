"use client";

import Link from "next/link";
import { BUTTON_STYLE, CopyButton } from "./copy-button";

export function ShareActions({ markdown, recheckHref }: { markdown: string; recheckHref: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <CopyButton label="Copy link" text={() => window.location.href} />
      <CopyButton label="Copy as Markdown" text={() => markdown} />
      <button type="button" className={BUTTON_STYLE} onClick={() => window.print()}>
        Print
      </button>
      {recheckHref !== null && (
        <Link href={recheckHref} className={BUTTON_STYLE} prefetch={false}>
          Check again now
        </Link>
      )}
    </div>
  );
}
