"use client";

import { CopyButton } from "./copy-button";

export function RedirectUri({ uri }: { uri: string }) {
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 overflow-x-auto rounded border border-line bg-page p-2">{uri}</code>
      <CopyButton label="Copy" text={() => uri} />
    </div>
  );
}
