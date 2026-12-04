import { describe, expect, test } from "vitest";
import { Guide } from "@/domain/guide";
import { dropboxRecord } from "./fixtures/guide";

const guide = new Guide(dropboxRecord());

describe("guide", () => {
  test("adds step times into hands-on effort", () => {
    expect([guide.effort().min, guide.effort().max]).toEqual([35, 55]);
  });

  test("rates itself from its approval profile and effort", () => {
    expect(guide.difficultyLabel()).toBe("Moderate");
  });

  test("has no rating when the app offers no OAuth", () => {
    const record = dropboxRecord();
    record.oauth = "not_offered";

    expect(new Guide(record).rating()).toBeNull();
    expect(new Guide(record).difficultyLabel()).toBe("No OAuth");
  });

  test("starts with the first step that has a link", () => {
    expect(guide.firstLink()).toBe("https://www.dropbox.com/developers/reference/developer-guide");
  });

  test.each([
    [[], "s1"],
    [["s1"], "s2"],
    [["s1", "s2"], null],
  ])("picks the next step after %j", (done, next) => {
    expect(guide.nextStep(new Set(done))).toBe(next);
  });

  test.each([
    ["This guide assumes a product with its own users.", "A product with its own users."],
    ["A product with its own users.", "A product with its own users."],
  ])("names the covered path without repeating itself", (assumes, shown) => {
    expect(new Guide({ ...dropboxRecord(), assumes }).assumedPath()).toBe(shown);
  });

  test("copies the whole guide as Markdown", () => {
    const markdown = guide.toMarkdown("https://runway.example/apps/dropbox");

    expect(markdown).toContain("# Dropbox: OAuth app setup and approval");
    expect(markdown).toContain(
      "Difficulty: Moderate · Your time: about 35-55 minutes · Waiting: Not published · Before you can submit: 50 linked users",
    );
    expect(markdown).toContain("Dropbox's review: Works up to a limit, then review · Each customer's admin: Not needed");
    expect(markdown).toContain("### Submit for review\n- [ ] Apply for production (about 30-45 minutes):");
    expect(markdown).toContain("1. Developer guide: https://www.dropbox.com/developers/reference/developer-guide");
    expect(markdown).toContain("Checked on 2026-12-04. Reviewed by me. https://runway.example/apps/dropbox");
    expect(markdown).not.toContain("## Other paths");
  });
});
