"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function GuideNotFound() {
  const slug = usePathname().split("/").at(-1) ?? "";
  const name = slug.replace(/-/g, " ");
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-16">
      <h1 className="text-2xl font-semibold">There&apos;s no guide for “{name}” yet.</h1>
      <p className="mt-3 text-muted">The agent can research it now. It usually takes about a minute.</p>
      <p className="mt-6 flex gap-4">
        <Link href={`/generate?q=${encodeURIComponent(name)}`} className="rounded-lg bg-accent px-5 py-2.5 font-medium text-white">
          Research {name}
        </Link>
        <Link href="/#library" className="py-2.5 text-accent underline">
          Browse the library
        </Link>
      </p>
    </main>
  );
}
