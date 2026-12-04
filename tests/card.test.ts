import { describe, expect, test } from "vitest";
import { cardOf, filterCards, NO_FILTERS, reviewedFirst } from "@/domain/card";
import { dropboxRecord } from "./fixtures/guide";

const dropbox = cardOf(dropboxRecord());
const draft = cardOf({ ...dropboxRecord(), slug: "asana", name: "Asana", category: "Project management", status: "generated" });

describe("library cards", () => {
  test("summarise a guide", () => {
    expect(dropbox).toMatchObject({
      band: "moderate",
      difficulty: "Moderate",
      wait: "Not published",
      gateLabel: "Works up to a limit, then review",
      logo: "https://logos.composio.dev/api/dropbox",
    });
  });

  test.each([
    [{ text: "  drop " }, ["dropbox"]],
    [{ status: "generated" as const }, ["asana"]],
    [{ category: "Files & docs" as const }, ["dropbox"]],
    [{ band: "very_hard" as const }, []],
    [{ gate: "limited_until_approved" as const }, ["dropbox", "asana"]],
  ])("filter by %j", (change, slugs) => {
    expect(filterCards([dropbox, draft], { ...NO_FILTERS, ...change }).map((card) => card.slug)).toEqual(slugs);
  });

  test("list reviewed guides first", () => {
    expect(reviewedFirst([draft, dropbox]).map((card) => card.slug)).toEqual(["dropbox", "asana"]);
  });
});
