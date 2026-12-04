import { describe, expect, test } from "vitest";
import { Guide } from "@/domain/guide";
import { Library } from "@/domain/library";
import type { Difficulty } from "@/domain/rating";
import { libraryGuides } from "@/guides/store";

const library = Library.fromContent();
const guides = await Promise.all(library.apps.map((app) => libraryGuides().get(app.entry.slug)));
const reviewed = guides.filter((record) => record?.status === "reviewed");

const REVIEWED_RATINGS: Record<string, Difficulty> = {
  github: "easy",
  linear: "easy",
  notion: "easy",
  jira: "easy",
  dropbox: "moderate",
  salesforce: "moderate",
  quickbooks: "moderate",
  hubspot: "hard",
  zoom: "hard",
  shopify: "hard",
  xero: "hard",
  outlook: "hard",
  linkedin: "hard",
  slack: "very_hard",
  instagram: "very_hard",
  gmail: "very_hard",
};

describe("shipped library", () => {
  test("lists one hundred apps, each with a category", () => {
    expect(new Set(library.apps.map((app) => app.entry.slug)).size).toBe(100);
    expect(library.apps.every((app) => app.entry.category)).toBe(true);
  });

  test("has a valid guide for every app", () => {
    expect(library.apps.filter((_app, index) => guides[index] === null).map((app) => app.entry.slug)).toEqual([]);
  });

  test("copies the Gmail guide as Markdown with its rating, assessment and sources", () => {
    const gmail = guides.find((record) => record?.slug === "gmail")!;

    const markdown = new Guide(gmail).toMarkdown("https://oauth-runway-seven.vercel.app/apps/gmail");

    expect(markdown).toContain("Very hard");
    expect(markdown.toLowerCase()).toContain("security assessment");
    expect(markdown.match(/^\d+\. .*https:\/\//gm)?.length).toBeGreaterThanOrEqual(5);
  });

  test("has sixteen hand-reviewed guides", () => {
    expect(reviewed.map((record) => record!.slug).sort()).toEqual(Object.keys(REVIEWED_RATINGS).sort());
  });

  test.each(reviewed.map((record) => [record!.slug, record!] as const))("rates the reviewed %s guide as expected", (slug, record) => {
    expect(new Guide(record).rating()?.band).toBe(REVIEWED_RATINGS[slug]);
  });

  test.each(reviewed.map((record) => [record!.slug, record!] as const))("gives the reviewed %s guide steps, fixes and sources", (_slug, record) => {
    expect(record.phases.length).toBeGreaterThan(0);
    expect(record.blockers.length).toBeGreaterThanOrEqual(2);
    expect(record.sources.some((source) => source.official)).toBe(true);
  });
});
