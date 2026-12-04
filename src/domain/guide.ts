import type { GuideRecord } from "@/guides/schema";
import { ADMIN_RULES, ApprovalProfile, GATE_RULES } from "./approval";
import { Rating } from "./rating";
import { BusinessDayRange, MinuteRange } from "./ranges";

export const PHASES = ["prepare", "create", "configure", "test", "submit", "wait", "launch"] as const;

export type Phase = (typeof PHASES)[number];

export const PHASE_LABELS: Record<Phase, string> = {
  prepare: "Prepare",
  create: "Create the app",
  configure: "Configure",
  test: "Test",
  submit: "Submit for review",
  wait: "While you wait",
  launch: "Launch",
};

export const FACT_TOPICS = [
  "create_app",
  "prerequisite",
  "redirect_uri",
  "scopes",
  "tokens",
  "pre_approval_limits",
  "review_required",
  "review_steps",
  "review_timeline",
  "cost",
  "renewal",
  "rejection_reasons",
  "support_contact",
  "rate_limits",
  "admin_approval",
  "other",
] as const;

export type FactTopic = (typeof FACT_TOPICS)[number];

function section(heading: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : [`## ${heading}`, ...lines, ""];
}

export class Guide {
  constructor(readonly record: GuideRecord) {}

  approval(): ApprovalProfile {
    const { gate, admin, flags, wait } = this.record.approval;
    return new ApprovalProfile(gate, admin, flags, new BusinessDayRange(wait.minBusinessDays, wait.maxBusinessDays));
  }

  effort(): MinuteRange {
    return this.steps().reduce(
      (total, step) => total.add(new MinuteRange(step.minutes.min, step.minutes.max)),
      MinuteRange.zero(),
    );
  }

  rating(): Rating | null {
    return this.record.oauth === "not_offered" ? null : Rating.of(this.approval(), this.effort());
  }

  difficultyLabel(): string {
    return this.rating()?.label ?? "No OAuth";
  }

  firstLink(): string | null {
    return this.steps().find((step) => step.link !== null)?.link ?? null;
  }

  nextStep(done: ReadonlySet<string>): string | null {
    return this.steps().find((step) => !done.has(step.id))?.id ?? null;
  }

  toMarkdown(url: string): string {
    return [
      ...this.markdownHeader(),
      ...section(
        "What works before approval",
        this.record.beforeApproval.map((item) => `- ${item.text}`),
      ),
      ...this.markdownChecklist(),
      ...section(
        "What the review asks for",
        this.record.reviewNeeds.map((item) => `- ${item.text}`),
      ),
      ...section(
        "If you get stuck",
        this.record.blockers.map(
          (blocker) =>
            `- **${blocker.title}.** You'll see: ${blocker.symptom} What to do: ${blocker.fix}` +
            (blocker.contact === null ? "" : ` ${blocker.contact}`),
        ),
      ),
      ...section(
        "Other paths",
        this.record.paths.map((path) => `- **${path.label}.** ${path.when} ${path.difference}`),
      ),
      ...section(
        "Sources",
        this.record.sources.map((source, index) => `${index + 1}. ${source.title}: ${source.url}`),
      ),
      `Checked on ${this.record.checkedOn}. ${this.statusLine()} ${url}`,
      "",
    ].join("\n");
  }

  assumedPath(): string {
    const path = this.record.assumes.replace(/^this guide assumes( that)?:?\s*/i, "");
    return path.charAt(0).toUpperCase() + path.slice(1);
  }

  statusLine(): string {
    return this.record.status === "reviewed" ? "Reviewed by me." : "Agent draft, not reviewed yet.";
  }

  private steps(): GuideRecord["phases"][number]["steps"] {
    return this.record.phases.flatMap((phase) => phase.steps);
  }

  private markdownHeader(): string[] {
    const { name, provider, summary, approval } = this.record;
    const milestones = approval.milestones.map((item) => item.text).join("; ");
    return [
      `# ${name}: OAuth app setup and approval`,
      "",
      [
        `Difficulty: ${this.difficultyLabel()}`,
        `Your time: ${this.effort().format()}`,
        `Waiting: ${this.approval().wait.format()}`,
        `Before you can submit: ${milestones || "nothing"}`,
      ].join(" · "),
      `${provider}'s review: ${GATE_RULES[approval.gate].label} · Each customer's admin: ${ADMIN_RULES[approval.admin].label}`,
      "",
      summary,
      "",
    ];
  }

  private markdownChecklist(): string[] {
    const phases = this.record.phases.flatMap((phase) => [
      `### ${PHASE_LABELS[phase.phase]}`,
      ...phase.steps.map((step) => {
        const time = new MinuteRange(step.minutes.min, step.minutes.max).format();
        const link = step.link === null ? "" : ` ${step.link}`;
        return `- [ ] ${step.title} (${time}): ${step.detail}${link}`;
      }),
    ]);
    return section("Checklist", phases);
  }
}
