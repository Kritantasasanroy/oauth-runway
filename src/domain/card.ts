import type { GuideRecord } from "@/guides/schema";
import { GATE_RULES, type ProviderGate } from "./approval";
import type { Category } from "./app";
import { Guide } from "./guide";
import type { Difficulty } from "./rating";

export interface GuideCard {
  slug: string;
  name: string;
  category: Category | null;
  logo: string | null;
  band: Difficulty | null;
  difficulty: string;
  effort: string;
  wait: string;
  gate: ProviderGate;
  gateLabel: string;
  status: GuideRecord["status"];
  checkedOn: string;
}

export interface CardFilters {
  text: string;
  band: Difficulty | "";
  gate: ProviderGate | "";
  status: GuideRecord["status"] | "";
  category: Category | "";
}

export const NO_FILTERS: CardFilters = { text: "", band: "", gate: "", status: "", category: "" };

export function logoUrl(composioToolkit: string | null): string | null {
  return composioToolkit === null ? null : `https://logos.composio.dev/api/${composioToolkit}`;
}

export function cardOf(record: GuideRecord): GuideCard {
  const guide = new Guide(record);
  const approval = guide.approval();
  return {
    slug: record.slug,
    name: record.name,
    category: record.category,
    logo: logoUrl(record.composioToolkit),
    band: guide.rating()?.band ?? null,
    difficulty: guide.difficultyLabel(),
    effort: guide.effort().format(),
    wait: approval.wait.format(),
    gate: approval.gate,
    gateLabel: GATE_RULES[approval.gate].label,
    status: record.status,
    checkedOn: record.checkedOn,
  };
}

export function filterCards(cards: readonly GuideCard[], filters: CardFilters): GuideCard[] {
  const text = filters.text.trim().toLowerCase();
  return cards.filter(
    (card) =>
      card.name.toLowerCase().includes(text) &&
      (filters.band === "" || card.band === filters.band) &&
      (filters.gate === "" || card.gate === filters.gate) &&
      (filters.status === "" || card.status === filters.status) &&
      (filters.category === "" || card.category === filters.category),
  );
}

export function reviewedFirst(cards: readonly GuideCard[]): GuideCard[] {
  return [...cards].sort(
    (first, second) =>
      Number(second.status === "reviewed") - Number(first.status === "reviewed") || first.name.localeCompare(second.name),
  );
}
