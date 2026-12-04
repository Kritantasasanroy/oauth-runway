import { z } from "zod";
import { ADMIN_APPROVALS, PROVIDER_GATES, type ApprovalFlags } from "@/domain/approval";
import { Guide } from "@/domain/guide";
import { DIFFICULTY_BANDS } from "@/domain/rating";
import type { GuideRecord } from "@/guides/schema";

const WAIT_TOLERANCE = 0.5;
const FLAGS: ReadonlyArray<keyof ApprovalFlags> = ["businessVerification", "feeOrPaidPlan", "demoVideo", "verifiedDomain"];

const answerSchema = z.object({
  gate: z.enum(PROVIDER_GATES),
  admin: z.enum(ADMIN_APPROVALS),
  band: z.enum(DIFFICULTY_BANDS.map((rule) => rule.band)).nullable(),
  wait: z.string(),
});

const rowSchema = z.object({
  slug: z.string(),
  name: z.string(),
  expected: answerSchema,
  agent: answerSchema,
  matches: z.object({
    gate: z.boolean(),
    admin: z.boolean(),
    band: z.boolean(),
    wait: z.boolean(),
    milestones: z.boolean(),
    flags: z.number().int().min(0).max(FLAGS.length),
  }),
});

const COMPARED = ["gate", "admin", "band", "wait", "milestones"] as const;

const total = z.number().int().min(0);

export const evaluationSchema = z.object({
  ranOn: z.iso.date(),
  apps: z.array(rowSchema),
  failed: z.array(z.string()),
  totals: z.object({ gate: total, admin: total, band: total, wait: total, milestones: total }),
});

export type Evaluation = z.infer<typeof evaluationSchema>;
export type EvaluationRow = Evaluation["apps"][number];

function answerOf(record: GuideRecord): EvaluationRow["expected"] {
  const guide = new Guide(record);
  return {
    gate: record.approval.gate,
    admin: record.approval.admin,
    band: guide.rating()?.band ?? null,
    wait: guide.approval().wait.format(),
  };
}

function waitsAgree(expected: number | null, actual: number | null): boolean {
  if (expected === null || actual === null) {
    return expected === actual;
  }
  return Math.abs(actual - expected) <= expected * WAIT_TOLERANCE;
}

export function compareGuides(reviewed: GuideRecord, agent: GuideRecord): EvaluationRow {
  const expected = answerOf(reviewed);
  const actual = answerOf(agent);
  return {
    slug: reviewed.slug,
    name: reviewed.name,
    expected,
    agent: actual,
    matches: {
      gate: expected.gate === actual.gate,
      admin: expected.admin === actual.admin,
      band: expected.band === actual.band,
      wait: waitsAgree(new Guide(reviewed).approval().wait.longest(), new Guide(agent).approval().wait.longest()),
      milestones: (reviewed.approval.milestones.length === 0) === (agent.approval.milestones.length === 0),
      flags: FLAGS.filter((flag) => reviewed.approval.flags[flag] === agent.approval.flags[flag]).length,
    },
  };
}

export function totalsOf(rows: readonly EvaluationRow[]): Evaluation["totals"] {
  const [gate, admin, band, wait, milestones] = COMPARED.map((field) => rows.filter((row) => row.matches[field]).length);
  return evaluationSchema.shape.totals.parse({ gate, admin, band, wait, milestones });
}
