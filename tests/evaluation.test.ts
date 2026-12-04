import { describe, expect, test } from "vitest";
import { compareGuides, totalsOf } from "@/investigation/evaluation";
import { dropboxRecord } from "./fixtures/guide";

function agentRecord() {
  const record = dropboxRecord();
  record.status = "generated";
  return record;
}

describe("comparing the agent with a reviewed guide", () => {
  test("agrees on every field when the answers are the same", () => {
    const row = compareGuides(dropboxRecord(), agentRecord());

    expect(row.matches).toEqual({ gate: true, admin: true, band: true, wait: true, milestones: true, flags: 4 });
  });

  test("shows where the agent differs", () => {
    const agent = agentRecord();
    agent.approval.gate = "app_review";
    agent.approval.milestones = [];
    agent.approval.flags.demoVideo = true;
    agent.approval.flagFacts = ["F1"];

    const row = compareGuides(dropboxRecord(), agent);

    expect(row.matches).toEqual({ gate: false, admin: true, band: false, wait: true, milestones: false, flags: 3 });
    expect([row.expected.band, row.agent.band]).toEqual(["moderate", "hard"]);
    expect(totalsOf([row])).toEqual({ gate: 0, admin: 1, band: 0, wait: 1, milestones: 0 });
  });

  test.each([
    [10, 14, true],
    [10, 16, false],
    [10, null, false],
  ])("treats a longest wait of %s against %s as agreement: %s", (expected, actual, agrees) => {
    const reviewed = dropboxRecord();
    reviewed.approval.wait.maxBusinessDays = expected;
    const agent = agentRecord();
    agent.approval.wait.maxBusinessDays = actual;

    expect(compareGuides(reviewed, agent).matches.wait).toBe(agrees);
  });
});
