import { describe, expect, test } from "vitest";
import { FactSheet, parseExtraction, quoteAppears } from "@/investigation/facts";
import { dropboxExtraction, dropboxPages, dropboxSheet, GUIDE_URL } from "./fixtures/evidence";

describe("quote checking", () => {
  const page = "You’ll need to create a **Dropbox app** in the [Developer Console](https://x.test/apps) first.";

  test("matches across curly quotes, emphasis and link markup", () => {
    expect(quoteAppears("You'll need to create a Dropbox app in the Developer Console", page)).toBe(true);
  });

  test("matches across relative links and stray spaces before punctuation", () => {
    const converted = "The app must have a [publisher domain](howto-configure) set . Then continue.";

    expect(quoteAppears("The app must have a publisher domain set. Then continue", converted)).toBe(true);
  });

  test("rejects words the page never says", () => {
    expect(quoteAppears("You'll need to buy a Dropbox app in the Developer Console", page)).toBe(false);
  });

  test("rejects quotes too short to prove anything", () => {
    expect(quoteAppears("create a Dropbox app", page)).toBe(false);
  });
});

describe("fact sheet", () => {
  test("keeps only facts whose quote is on their page", () => {
    const sheet = dropboxSheet();

    expect(sheet.facts.map((fact) => fact.id)).toEqual(["F1", "F2", "F3", "F4", "F5"]);
    expect(sheet.quoted).toBe(6);
    expect(sheet.facts.some((fact) => fact.text.includes("within an hour"))).toBe(false);
    expect(sheet.sources).toEqual([{ id: "S1", url: GUIDE_URL, title: "Developer guide", official: true }]);
  });

  test("ignores pages marked as irrelevant", () => {
    const sheet = FactSheet.verify(dropboxPages(), new Map([["S1", { ...dropboxExtraction(), relevant: false }]]));

    expect(sheet.facts).toEqual([]);
  });

  test("notes when the sources agree there is no OAuth", () => {
    const refusal = { relevant: false, oauth_offered: "no" as const, facts: [] };
    const sheet = FactSheet.verify(dropboxPages(), new Map([["S1", refusal], ["S2", refusal]]));

    expect(sheet.offersNoOAuth).toBe(true);
  });

  test("reads an extraction reply with surrounding text and unknown topics", () => {
    const reply = 'Here: {"relevant":true,"oauth_offered":"maybe","facts":[{"topic":"pricing","fact":"a","quote":"b"}]}';

    expect(parseExtraction(reply)).toEqual({
      relevant: true,
      oauth_offered: "unclear",
      facts: [{ topic: "other", fact: "a", quote: "b" }],
    });
  });
});
