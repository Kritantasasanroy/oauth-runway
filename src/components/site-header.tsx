import Link from "next/link";

export const REPOSITORY_URL = "https://github.com/Kritantasasanroy/oauth-runway";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface print:hidden">
      <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <path d="M7 21 10 1h2l3 20z" fill="currentColor" opacity="0.15" />
            <path d="M11 3v3m0 3v3m0 3v4" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          OAuth Runway
        </Link>
        <nav aria-label="Main" className="flex gap-5 text-sm text-muted">
          <Link href="/#library" className="hover:text-ink">
            Library
          </Link>
          <Link href="/method" className="hover:text-ink">
            How it works
          </Link>
          <a href={REPOSITORY_URL} className="hover:text-ink">
            Source
          </a>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line print:hidden">
      <p className="mx-auto max-w-[1100px] px-4 py-6 text-sm text-muted">
        Built by Kritanta Sasan Roy.{" "}
        <a href={REPOSITORY_URL} className="underline">
          Source on GitHub
        </a>
        . Every guide shows the date its sources were read.
      </p>
    </footer>
  );
}
