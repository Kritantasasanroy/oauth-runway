"use client";

import { useState } from "react";

export const BUTTON_STYLE = "rounded-lg border border-line bg-surface px-3 py-1.5 text-sm hover:border-muted";

export function CopyButton({ label, text }: { label: string; text: () => string }) {
  const [notice, setNotice] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text());
      setNotice("Copied");
    } catch (error) {
      setNotice(`Copying failed: ${error instanceof Error ? error.message : "the browser refused"}`);
    }
  }

  return (
    <span className="inline-flex items-center gap-2 print:hidden">
      <button type="button" className={BUTTON_STYLE} onClick={copy}>
        {label}
      </button>
      <span className="text-sm text-muted" aria-live="polite">
        {notice}
      </span>
    </span>
  );
}
