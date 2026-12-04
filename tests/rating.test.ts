import { describe, expect, test } from "vitest";
import { ApprovalProfile, type AdminApproval, type ProviderGate } from "@/domain/approval";
import { BusinessDayRange, MinuteRange } from "@/domain/ranges";
import { Rating, type Difficulty } from "@/domain/rating";

type Flag = "business" | "fee" | "demo";
type Row = [string, ProviderGate, AdminApproval, Flag[], number | null, boolean, number, Difficulty];

const rows: Row[] = [
  ["GitHub", "none", "usually", [], null, false, 1, "easy"],
  ["Linear", "listing_only", "sometimes", [], null, false, 0, "easy"],
  ["Notion", "listing_only", "sometimes", [], null, false, 0, "easy"],
  ["Jira", "none", "sometimes", [], null, false, 0, "easy"],
  ["Dropbox", "limited_until_approved", "never", [], null, false, 2, "moderate"],
  ["HubSpot", "limited_until_approved", "usually", [], 10, false, 3, "moderate"],
  ["Zoom", "app_review", "sometimes", [], 5, false, 3, "moderate"],
  ["Outlook", "identity_verification", "usually", [], null, false, 3, "moderate"],
  ["QuickBooks", "questionnaire", "usually", [], null, false, 2, "moderate"],
  ["Xero", "limited_until_approved", "sometimes", ["fee"], null, false, 3, "moderate"],
  ["Salesforce", "none", "always", [], null, true, 3, "moderate"],
  ["Slack", "limited_until_approved", "sometimes", ["demo"], 60, false, 5, "hard"],
  ["Shopify", "app_review", "sometimes", [], 21, false, 4, "hard"],
  ["Instagram", "app_review", "never", ["business", "demo"], 5, false, 5, "hard"],
  ["LinkedIn", "app_review", "never", ["business", "demo"], null, false, 5, "hard"],
  ["Gmail", "security_assessment", "sometimes", ["fee", "demo"], 30, false, 8, "very_hard"],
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
  test.each(rows)("rates %s", (_app, gate, admin, flags, maxWait, longSetup, score, band) => {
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
