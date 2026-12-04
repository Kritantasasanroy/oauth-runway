"use client";

import Link from "next/link";
import { useState } from "react";
import { GATE_RULES, PROVIDER_GATES } from "@/domain/approval";
import { CATEGORIES } from "@/domain/app";
import { filterCards, NO_FILTERS, type CardFilters, type GuideCard } from "@/domain/card";
import { readableDate } from "@/domain/dates";
import { DIFFICULTY_BANDS } from "@/domain/rating";
import { AppLogo } from "./app-logo";
import { DifficultyPill } from "./difficulty-pill";

interface Choice {
  value: string;
  label: string;
}

const BAND_CHOICES = [...DIFFICULTY_BANDS].reverse().map((rule) => ({ value: rule.band, label: rule.label }));
const GATE_CHOICES = PROVIDER_GATES.map((gate) => ({ value: gate, label: GATE_RULES[gate].label }));
const STATUS_CHOICES = [
  { value: "reviewed", label: "Reviewed" },
  { value: "generated", label: "Agent draft" },
];
const CATEGORY_CHOICES = CATEGORIES.map((category) => ({ value: category, label: category }));

function Select(props: { label: string; value: string; choices: Choice[]; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {props.label}
      <select
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
      >
        <option value="">All</option>
        {props.choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Card({ card }: { card: GuideCard }) {
  const status = card.status === "reviewed" ? "Reviewed" : "Agent draft";
  return (
    <Link href={`/apps/${card.slug}`} className="flex w-full flex-col gap-3 rounded-lg border border-line bg-surface p-4 hover:border-muted">
      <div className="flex items-center gap-3">
        <AppLogo logo={card.logo} name={card.name} size={32} />
        <div className="min-w-0">
          <p className="truncate font-medium">{card.name}</p>
          <p className="text-xs text-muted">{card.category}</p>
        </div>
      </div>
      <div>
        <DifficultyPill band={card.band} label={card.difficulty} />
      </div>
      <p className="text-sm tabular-nums">
        {card.effort} of work · wait: {card.wait.toLowerCase()}
      </p>
      <p className="text-sm text-muted">{card.gateLabel}</p>
      <p className="mt-auto text-xs text-muted">
        {status} · {readableDate(card.checkedOn)}
      </p>
    </Link>
  );
}

export function LibraryBrowser({ cards }: { cards: GuideCard[] }) {
  const [filters, setFilters] = useState<CardFilters>(NO_FILTERS);
  const shown = filterCards(cards, filters);
  const pick = <Key extends keyof CardFilters>(key: Key, choices: ReadonlyArray<{ value: CardFilters[Key] }>) => {
    return (value: string) => {
      const match = choices.find((choice) => choice.value === value);
      setFilters((current) => ({ ...current, [key]: match?.value ?? NO_FILTERS[key] }));
    };
  };

  return (
    <section id="library" aria-labelledby="library-heading" className="mt-14">
      <h2 id="library-heading" className="text-xl font-semibold">
        Library
      </h2>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Name
          <input
            value={filters.text}
            onChange={(event) => setFilters((current) => ({ ...current, text: event.target.value }))}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
          />
        </label>
        <Select label="Difficulty" value={filters.band} choices={BAND_CHOICES} onChange={pick("band", BAND_CHOICES)} />
        <Select label="Provider review" value={filters.gate} choices={GATE_CHOICES} onChange={pick("gate", GATE_CHOICES)} />
        <Select
          label="Status"
          value={filters.status}
          choices={STATUS_CHOICES}
          onChange={pick("status", [{ value: "reviewed" }, { value: "generated" }])}
        />
        <Select label="Category" value={filters.category} choices={CATEGORY_CHOICES} onChange={pick("category", CATEGORY_CHOICES)} />
        <p className="ml-auto text-sm text-muted" aria-live="polite">
          Showing {shown.length} of {cards.length}
        </p>
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((card) => (
          <li key={card.slug} className="flex">
            <Card card={card} />
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="mt-6 text-muted">No guide matches these filters.</p>}
    </section>
  );
}
