"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Library } from "@/domain/library";
import type { GuideCard } from "@/domain/card";
import { DifficultyPill } from "./difficulty-pill";

const SUGGESTIONS = 6;
const library = Library.fromContent();

export function guidePath(query: string): string {
  const app = library.find(query);
  return app === null ? `/generate?q=${encodeURIComponent(query.trim())}` : `/apps/${app.entry.slug}`;
}

export function Lookup({ cards }: { cards: GuideCard[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const wanted = query.trim().toLowerCase();
  const matches =
    wanted === ""
      ? []
      : library.apps
          .filter(({ entry }) => [entry.name, ...entry.aliases].some((label) => label.toLowerCase().includes(wanted)))
          .flatMap(({ entry }) => cards.filter((card) => card.slug === entry.slug))
          .slice(0, SUGGESTIONS);

  function submit(event: FormEvent) {
    event.preventDefault();
    const chosen = matches[active];
    if (chosen !== undefined) {
      router.push(`/apps/${chosen.slug}`);
    } else if (wanted !== "") {
      router.push(guidePath(query));
    }
  }

  function move(step: number) {
    setActive((current) => Math.max(-1, Math.min(matches.length - 1, current + step)));
  }

  return (
    <form onSubmit={submit} className="relative max-w-xl">
      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              move(event.key === "ArrowDown" ? 1 : -1);
            }
          }}
          maxLength={200}
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls="suggestions"
          aria-activedescendant={active >= 0 ? `suggestion-${active}` : undefined}
          aria-label="App name or website"
          placeholder="App name or website, e.g. HubSpot or hubspot.com"
          className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-4 py-3"
        />
        <button type="submit" className="rounded-lg bg-accent px-5 py-3 font-medium text-white hover:bg-accent-strong">
          Look up
        </button>
      </div>
      {matches.length > 0 && (
        <ul id="suggestions" role="listbox" className="absolute z-10 mt-1 w-full rounded-lg border border-line bg-surface">
          {matches.map((card, index) => (
            <li key={card.slug} id={`suggestion-${index}`} role="option" aria-selected={index === active}>
              <Link
                href={`/apps/${card.slug}`}
                className={`flex items-center justify-between px-4 py-2 hover:bg-page ${index === active ? "bg-page" : ""}`}
              >
                <span>{card.name}</span>
                <DifficultyPill band={card.band} label={card.difficulty} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
