import { describe, expect, test } from "vitest";
import { ApprovalProfile, type AdminApproval, type ProviderGate } from "@/domain/approval";
import { Guide } from "@/domain/guide";
import { BusinessDayRange, MinuteRange } from "@/domain/ranges";
import { Rating, type Difficulty } from "@/domain/rating";
import { libraryGuides } from "@/guides/store";

type Flag = "business" | "fee" | "demo";
type Row = [string, ProviderGate, AdminApproval, number, Difficulty];

const reviewed: Row[] = [
  ["github", "none", "usually", 1, "easy"],
  ["linear", "listing_only", "sometimes", 0, "easy"],
  ["notion", "listing_only", "sometimes", 0, "easy"],
  ["jira", "none", "sometimes", 1, "easy"],
  ["dropbox", "limited_until_approved", "never", 2, "moderate"],
  ["salesforce", "none", "always", 3, "moderate"],
  ["quickbooks", "questionnaire", "usually", 2, "moderate"],
  ["hubspot", "limited_until_approved", "usually", 4, "hard"],
  ["zoom", "app_review", "sometimes", 4, "hard"],
  ["shopify", "app_review", "sometimes", 4, "hard"],
  ["xero", "limited_until_approved", "sometimes", 4, "hard"],
  ["outlook", "identity_verification", "usually", 5, "hard"],
  ["linkedin", "app_review", "never", 5, "hard"],
  ["slack", "limited_until_approved", "sometimes", 6, "very_hard"],
  ["instagram", "app_review", "never", 6, "very_hard"],
  ["gmail", "security_assessment", "sometimes", 9, "very_hard"],
];

type Case = [string, ProviderGate, AdminApproval, Flag[], number | null, boolean, number, Difficulty];

const rules: Case[] = [
  ["nothing to review", "listing_only", "sometimes", [], null, false, 0, "easy"],
  ["an admin who usually steps in", "none", "usually", [], null, false, 1, "easy"],
  ["a cap with a short wait", "limited_until_approved", "never", [], 10, false, 2, "moderate"],
  ["a review with a wait over ten days", "app_review", "sometimes", [], 21, false, 4, "hard"],
  ["a demo video and a very long wait", "limited_until_approved", "sometimes", ["demo"], 60, false, 5, "hard"],
  ["a long setup on top of an admin", "none", "always", [], null, true, 3, "moderate"],
  ["an assessment with a fee and a video", "security_assessment", "sometimes", ["fee", "demo"], 30, false, 8, "very_hard"],
];

function profile(gate: ProviderGate, admin: AdminApproval, flags: Flag[], maxWait: number | null) {
  return new ApprovalProfile(
    gate,
    admin,
    {
      businessVerification: flags.includes("business"),
      feeOrPaidPlan: flags.includes("fee"),
      demoVideo: flags.includes("demo"),
      verifiedDomain: false,
    },
    new BusinessDayRange(null, maxWait),
  );
}

describe("difficulty rating", () => {
  test.each(reviewed)("rates the saved %s guide as the table says", async (slug, gate, admin, score, band) => {
    const record = (await libraryGuides().get(slug))!;

    const rating = new Guide(record).rating()!;

    expect([record.approval.gate, record.approval.admin, rating.score, rating.band]).toEqual([gate, admin, score, band]);
  });

  test.each(rules)("scores %s", (_case, gate, admin, flags, maxWait, longSetup, score, band) => {
    const effort = new MinuteRange(60, longSetup ? 600 : 180);

    const rating = Rating.of(profile(gate, admin, flags, maxWait), effort);

    expect([rating.score, rating.band]).toEqual([score, band]);
  });

  test("scores a verified domain as nothing", () => {
    const approval = new ApprovalProfile(
      "none",
      "never",
      { businessVerification: false, feeOrPaidPlan: false, demoVideo: false, verifiedDomain: true },
      new BusinessDayRange(null, null),
    );

    expect(Rating.of(approval, new MinuteRange(10, 20)).reasons).toEqual([]);
  });

  test("names every rule that added points", () => {
    const rating = Rating.of(profile("app_review", "usually", ["demo"], 40), new MinuteRange(60, 120));

    expect(rating.reasons).toEqual([
      { label: "Provider: Review before launch", points: 3 },
      { label: "Each customer's admin: Usually needed", points: 1 },
      { label: "A demo video or screencast is required", points: 1 },
      { label: "Review can take over 30 business days", points: 2 },
    ]);
    expect(rating.label).toBe("Very hard");
  });
});
