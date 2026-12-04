import type { BusinessDayRange } from "./ranges";

export const PROVIDER_GATES = [
  "none",
  "listing_only",
  "questionnaire",
  "limited_until_approved",
  "identity_verification",
  "app_review",
  "security_assessment",
  "partner_program",
] as const;

export type ProviderGate = (typeof PROVIDER_GATES)[number];

export const ADMIN_APPROVALS = ["never", "sometimes", "usually", "always"] as const;

export type AdminApproval = (typeof ADMIN_APPROVALS)[number];

export interface ApprovalFlags {
  businessVerification: boolean;
  feeOrPaidPlan: boolean;
  demoVideo: boolean;
  verifiedDomain: boolean;
}

export interface ScoredRule {
  label: string;
  points: number;
}

export const GATE_RULES: Record<ProviderGate, ScoredRule> = {
  none: { label: "No review", points: 0 },
  listing_only: { label: "Review only to be listed", points: 0 },
  questionnaire: { label: "Questionnaire before launch", points: 1 },
  limited_until_approved: { label: "Works up to a limit, then review", points: 2 },
  identity_verification: { label: "Verify who you are", points: 2 },
  app_review: { label: "Review before launch", points: 3 },
  security_assessment: { label: "Security assessment", points: 5 },
  partner_program: { label: "Partner program", points: 5 },
};

export const ADMIN_RULES: Record<AdminApproval, ScoredRule> = {
  never: { label: "Not needed", points: 0 },
  sometimes: { label: "Only if their admin restricts apps", points: 0 },
  usually: { label: "Usually needed", points: 1 },
  always: { label: "Always needed", points: 2 },
};

export const FLAG_RULES: ReadonlyArray<ScoredRule & { flag: keyof ApprovalFlags }> = [
  { flag: "businessVerification", label: "Business verification is required", points: 1 },
  { flag: "feeOrPaidPlan", label: "A fee or paid plan is required to launch", points: 1 },
  { flag: "demoVideo", label: "A demo video or screencast is required", points: 1 },
];

export const WAIT_RULES = [
  { overDays: 30, points: 2 },
  { overDays: 10, points: 1 },
] as const;

export class ApprovalProfile {
  constructor(
    readonly gate: ProviderGate,
    readonly admin: AdminApproval,
    readonly flags: ApprovalFlags,
    readonly wait: BusinessDayRange,
  ) {}

  scoredRules(): ScoredRule[] {
    const gate = GATE_RULES[this.gate];
    const admin = ADMIN_RULES[this.admin];
    return [
      { label: `Provider: ${gate.label}`, points: gate.points },
      { label: `Each customer's admin: ${admin.label}`, points: admin.points },
      ...this.flagRules(),
      ...this.waitRules(),
    ].filter((rule) => rule.points > 0);
  }

  private flagRules(): ScoredRule[] {
    return FLAG_RULES.filter((rule) => this.flags[rule.flag]).map(({ label, points }) => ({ label, points }));
  }

  private waitRules(): ScoredRule[] {
    const longest = this.wait.longest();
    const rule = WAIT_RULES.find((candidate) => longest !== null && longest > candidate.overDays);
    return rule ? [{ label: `Review can take over ${rule.overDays} business days`, points: rule.points }] : [];
  }
}
