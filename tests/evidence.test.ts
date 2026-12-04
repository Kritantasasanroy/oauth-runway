import { describe, expect, test } from "vitest";
import { addFact, missingQuotes } from "@/investigation/evidence";
import { dropboxRecord } from "./fixtures/guide";

const page = "Your app can link up to 500 users while in development status. Apply from the settings tab of your app.";
const claim = {
  url: "https://www.dropbox.com/developers/support",
  topic: "review_steps" as const,
  quote: "Apply from the settings tab of your app.",
  text: "Apply from the app settings.",
};

describe("adding a fact", () => {
  test("appends the fact and its page when the quote is there", () => {
    const record = addFact(dropboxRecord(), claim, page, ["dropbox.com"]);

    expect(record.facts.at(-1)).toMatchObject({ id: "F2", sourceId: "S2", verified: true });
    expect(record.sources.at(-1)).toMatchObject({ id: "S2", official: true });
  });

  test("refuses a quote the page does not say and shows the nearest text", () => {
    const wrong = { ...claim, quote: "Apply from the settings tab of your account." };

    expect(() => addFact(dropboxRecord(), wrong, page, [])).toThrow(/Closest passage: apply from the settings/);
  });
});

describe("rechecking sources", () => {
  test("passes quotes still on their pages", async () => {
    expect(await missingQuotes(dropboxRecord(), async () => page)).toEqual([]);
  });

  test("reports quotes that disappeared and pages that fail", async () => {
    const gone = await missingQuotes(dropboxRecord(), async () => "Nothing here.");
    const broken = await missingQuotes(dropboxRecord(), async () => Promise.reject(new Error("timeout")));

    expect(gone.map((item) => item.reason)).toEqual(["the quote is no longer on the page"]);
    expect(broken[0]?.reason).toBe("the page could not be read: timeout");
  });
});
