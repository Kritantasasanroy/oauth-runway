import { describe, expect, test } from "vitest";
import { assembleGuide, DraftError, type AppIdentity } from "@/investigation/draft";
import { draftPrompt, extractPrompt } from "@/investigation/prompts";
import { dropboxDraft } from "./fixtures/draft";
import { dropboxSheet, GUIDE_URL } from "./fixtures/evidence";

const app: AppIdentity = {
  slug: "dropbox",
  name: "Dropbox",
  provider: "Dropbox",
  website: "https://www.dropbox.com",
  category: "Files & docs",
  composioToolkit: "dropbox",
};

function assemble(draft: object) {
  return assembleGuide(JSON.stringify(draft), app, dropboxSheet(), "2026-12-04");
}

describe("draft assembly", () => {
  const record = assemble(dropboxDraft());

  test("orders phases and numbers steps for the checklist", () => {
    expect(record.phases.map((phase) => phase.phase)).toEqual(["create", "submit"]);
    expect(record.phases.flatMap((phase) => phase.steps.map((step) => `${step.id} ${step.title}`))).toEqual([
      "s1 Create the app",
      "s2 Name it",
      "s3 Apply",
    ]);
  });

  test("drops items that cite no verified fact", () => {
    expect(record.beforeApproval.map((item) => item.text)).toEqual(["Only your own account links."]);
  });

  test("never saves a link that no source contains", () => {
    expect(JSON.stringify(record)).not.toContain("phishing.test");
    expect(record.phases[0]?.steps[0]?.link).toBe(GUIDE_URL);
    expect(record.contacts).toEqual([{ label: "Guide", url: GUIDE_URL }]);
  });

  test("marks the guide as a draft and grades its evidence", () => {
    expect([record.status, record.checkedOn, record.confidence]).toEqual(["generated", "2026-12-04", "low"]);
  });

  test.each([
    ["a gate with no real fact", { ...dropboxDraft(), gate_facts: ["F77"] }, /provider gate needs/],
    ["a missing summary", { ...dropboxDraft(), summary: undefined }, /summary/],
  ])("reports %s", (_name, draft, problem) => {
    expect(() => assemble(draft)).toThrow(DraftError);
    expect(() => assemble(draft)).toThrow(expect.objectContaining({ problems: expect.arrayContaining([expect.stringMatching(problem)]) }));
  });

  test("reports a reply that is not JSON", () => {
    expect(() => assembleGuide("sorry", app, dropboxSheet(), "2026-12-04")).toThrow(DraftError);
  });
});

describe("prompts", () => {
  test("put the page text and facts where the model can see them", () => {
    const sheet = dropboxSheet();

    expect(extractPrompt("Dropbox", GUIDE_URL, "page words")).toContain(`from ${GUIDE_URL}.`);
    expect(draftPrompt("Dropbox", sheet.facts, sheet.sources, false)).toContain(
      "F1 | S1 | create_app | Apps are created in the Developer Console.",
    );
  });

  test("say when the sources report no OAuth", () => {
    expect(draftPrompt("Dropbox", [], [], true)).toContain("does not offer OAuth");
  });
});
