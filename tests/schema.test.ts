import { describe, expect, test } from "vitest";
import { guideRecordSchema, type GuideRecord } from "@/guides/schema";
import { dropboxRecord } from "./fixtures/guide";

function problemsAfter(change: (record: GuideRecord) => void): string {
  const record = dropboxRecord();
  change(record);
  const result = guideRecordSchema.safeParse(record);
  return result.success ? "" : result.error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`).join("\n");
}

describe("guide record schema", () => {
  test("accepts a complete guide", () => {
    expect(problemsAfter(() => {})).toBe("");
  });

  test.each<[string, (record: GuideRecord) => void, RegExp]>([
    ["a cited fact that does not exist", (r) => r.approval.gateFacts.push("F9"), /unknown fact F9/],
    ["a fact from a missing source", (r) => (r.facts[0]!.sourceId = "S7"), /unknown source S7/],
    ["a link no source contains", (r) => (r.contacts[0]!.url = "https://evil.example.com/"), /link not found/],
    ["a link that is only part of a quoted one", (r) => {
      r.facts[0]!.quote = "see https://www.dropbox.com/developers/apps/create for details";
      r.contacts[0]!.url = "https://www.dropbox.com/developers/apps";
    }, /link not found/],
    ["a step link no source contains", (r) => (r.phases[0]!.steps[0]!.link = "https://www.dropbox.com/login"), /link not found/],
    ["a step longer than forty hours", (r) => (r.phases[0]!.steps[0]!.minutes = { min: 0, max: 2401 }), /minutes\.max/],
    ["a plain http link", (r) => (r.contacts[0]!.url = "http://www.dropbox.com/"), /contacts\.0\.url/],
    ["a gate without a fact", (r) => (r.approval.gateFacts = []), /provider gate needs/],
    ["frequent admin approval without a fact", (r) => (r.approval.admin = "usually"), /admin approval "usually"/],
    ["a flag without a fact", (r) => (r.approval.flags.demoVideo = true), /flags need/],
    [
      "a reversed wait",
      (r) => Object.assign(r.approval.wait, { minBusinessDays: 9, maxBusinessDays: 3 }),
      /shortest wait is longer/,
    ],
    ["a reversed step time", (r) => (r.phases[0]!.steps[0]!.minutes = { min: 20, max: 5 }), /step s1 has/],
    ["repeated step ids", (r) => (r.phases[1]!.steps[0]!.id = "s1"), /step ids must be unique/],
    ["an OAuth guide without any step", (r) => (r.phases = []), /needs a checklist/],
    ["phases out of order", (r) => r.phases.reverse(), /phases must appear once each/],
    ["an unverified fact", (r) => Object.assign(r.facts[0]!, { verified: false }), /facts\.0\.verified/],
    ["a slug with spaces", (r) => (r.slug = "drop box"), /slug/],
  ])("rejects %s", (_name, change, message) => {
    expect(problemsAfter(change)).toMatch(message);
  });

  test("accepts a link quoted in full inside a fact", () => {
    expect(
      problemsAfter((r) => {
        r.facts[0]!.quote = "create it at https://www.dropbox.com/developers/apps/create.";
        r.contacts[0]!.url = "https://www.dropbox.com/developers/apps/create";
      }),
    ).toBe("");
  });

  test("lets a guide without OAuth skip the gate fact", () => {
    expect(problemsAfter((r) => Object.assign(r, { oauth: "not_offered", approval: { ...r.approval, gateFacts: [] } }))).toBe(
      "",
    );
  });
});
