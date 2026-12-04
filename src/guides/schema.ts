import { z } from "zod";
import { ADMIN_APPROVALS, PROVIDER_GATES } from "@/domain/approval";
import { CATEGORIES, SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/domain/app";
import { FACT_TOPICS, PHASES } from "@/domain/guide";

const MAX_STEP_MINUTES = 2400;

const httpsUrl = z.url({ protocol: /^https$/ });
const factIds = z.array(z.string());
const claim = z.object({ text: z.string().min(1), facts: factIds });
const minutes = z.number().int().min(0).max(MAX_STEP_MINUTES);

export const composioInfoSchema = z.object({
  toolkit: z.string(),
  managedOAuth: z.boolean(),
  oauthSupported: z.boolean(),
  requiredFields: z.array(z.object({ name: z.string(), label: z.string() })),
  defaultScopes: z.array(z.string()),
  redirectUri: httpsUrl,
  composioGuide: httpsUrl.nullable(),
  checkedOn: z.iso.date(),
});

const approvalSchema = z.object({
  gate: z.enum(PROVIDER_GATES),
  gateFacts: factIds,
  admin: z.enum(ADMIN_APPROVALS),
  adminFacts: factIds,
  flags: z.object({
    businessVerification: z.boolean(),
    feeOrPaidPlan: z.boolean(),
    demoVideo: z.boolean(),
    verifiedDomain: z.boolean(),
  }),
  flagFacts: factIds,
  wait: z.object({
    minBusinessDays: z.number().int().min(0).nullable(),
    maxBusinessDays: z.number().int().min(0).nullable(),
    note: z.string(),
    facts: factIds,
  }),
  milestones: z.array(claim),
});

const stepSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  detail: z.string().min(1),
  link: httpsUrl.nullable(),
  minutes: z.object({ min: minutes, max: minutes }),
  facts: factIds,
});

const recordShape = z.object({
  schemaVersion: z.literal(1),
  slug: z.string().max(SLUG_MAX_LENGTH).regex(SLUG_PATTERN),
  name: z.string().min(1),
  provider: z.string().min(1),
  website: httpsUrl,
  category: z.enum(CATEGORIES).nullable(),
  composioToolkit: z.string().nullable(),
  status: z.enum(["reviewed", "generated"]),
  checkedOn: z.iso.date(),
  oauth: z.enum(["offered", "not_offered", "unclear"]),
  confidence: z.enum(["high", "medium", "low"]),
  summary: z.string().min(1),
  assumes: z.string(),
  approval: approvalSchema,
  beforeApproval: z.array(claim),
  phases: z.array(z.object({ phase: z.enum(PHASES), steps: z.array(stepSchema).min(1) })),
  reviewNeeds: z.array(claim),
  blockers: z.array(
    z.object({
      title: z.string().min(1),
      symptom: z.string().min(1),
      fix: z.string().min(1),
      contact: httpsUrl.nullable(),
      facts: factIds,
    }),
  ),
  paths: z.array(z.object({ label: z.string().min(1), when: z.string(), difference: z.string(), facts: factIds })),
  contacts: z.array(z.object({ label: z.string().min(1), url: httpsUrl })),
  sources: z.array(z.object({ id: z.string(), url: httpsUrl, title: z.string(), official: z.boolean() })),
  facts: z.array(
    z.object({
      id: z.string(),
      sourceId: z.string(),
      topic: z.enum(FACT_TOPICS),
      text: z.string().min(1),
      quote: z.string().min(1),
      verified: z.literal(true),
    }),
  ),
  composio: composioInfoSchema.nullable(),
});

type RecordShape = z.infer<typeof recordShape>;

function citedFactIds(record: RecordShape): string[] {
  const { approval } = record;
  return [
    approval.gateFacts,
    approval.adminFacts,
    approval.flagFacts,
    approval.wait.facts,
    ...approval.milestones.map((item) => item.facts),
    ...record.beforeApproval.map((item) => item.facts),
    ...record.phases.flatMap((phase) => phase.steps.map((step) => step.facts)),
    ...record.reviewNeeds.map((item) => item.facts),
    ...record.blockers.map((item) => item.facts),
    ...record.paths.map((item) => item.facts),
  ].flat();
}

const URL_IN_TEXT = /https:\/\/[^\s<>()[\]"'`]+/g;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;

function urlsIn(text: string): string[] {
  return (text.match(URL_IN_TEXT) ?? []).map((url) => url.replace(TRAILING_PUNCTUATION, ""));
}

export function linkAllowed(url: string, record: Pick<RecordShape, "sources" | "facts">): boolean {
  return (
    record.sources.some((source) => source.url === url) ||
    record.facts.some((fact) => [...urlsIn(fact.quote), ...urlsIn(fact.text)].includes(url))
  );
}

function referenceProblems(record: RecordShape): string[] {
  const factsById = new Set(record.facts.map((fact) => fact.id));
  const sourcesById = new Set(record.sources.map((source) => source.id));
  const links = [
    ...record.phases.flatMap((phase) => phase.steps.map((step) => step.link)),
    ...record.blockers.map((blocker) => blocker.contact),
    ...record.contacts.map((contact) => contact.url),
  ].filter((link) => link !== null);
  return [
    ...citedFactIds(record)
      .filter((id) => !factsById.has(id))
      .map((id) => `unknown fact ${id}`),
    ...record.facts
      .filter((fact) => !sourcesById.has(fact.sourceId))
      .map((fact) => `unknown source ${fact.sourceId}`),
    ...links.filter((link) => !linkAllowed(link, record)).map((link) => `link not found in sources: ${link}`),
  ];
}

function approvalProblems({ approval, oauth }: RecordShape): string[] {
  const { gateFacts, admin, adminFacts, flags, flagFacts, wait } = approval;
  const problems: string[] = [];
  if (oauth !== "not_offered" && gateFacts.length === 0) {
    problems.push("the provider gate needs at least one fact");
  }
  if ((admin === "usually" || admin === "always") && adminFacts.length === 0) {
    problems.push(`admin approval "${admin}" needs at least one fact`);
  }
  if (Object.values(flags).includes(true) && flagFacts.length === 0) {
    problems.push("approval flags need at least one fact");
  }
  if (wait.minBusinessDays !== null && wait.maxBusinessDays !== null && wait.minBusinessDays > wait.maxBusinessDays) {
    problems.push("the shortest wait is longer than the longest wait");
  }
  return problems;
}

function checklistProblems({ phases, oauth }: RecordShape): string[] {
  const steps = phases.flatMap((phase) => phase.steps);
  const order = phases.map((phase) => PHASES.indexOf(phase.phase));
  const problems = steps
    .filter((step) => step.minutes.min > step.minutes.max)
    .map((step) => `step ${step.id} has a shortest time above its longest time`);
  if (oauth === "offered" && steps.length === 0) {
    problems.push("an app that offers OAuth needs a checklist of steps");
  }
  if (new Set(steps.map((step) => step.id)).size !== steps.length) {
    problems.push("step ids must be unique");
  }
  const expectedOrder = [...new Set(order)].sort((first, second) => first - second);
  if (order.join() !== expectedOrder.join()) {
    problems.push("phases must appear once each, in order");
  }
  return problems;
}

export const guideRecordSchema = recordShape.superRefine((record, ctx) => {
  const problems = [...referenceProblems(record), ...approvalProblems(record), ...checklistProblems(record)];
  for (const message of problems) {
    ctx.addIssue({ code: "custom", message });
  }
});

export type GuideRecord = z.infer<typeof guideRecordSchema>;
export type ComposioInfo = z.infer<typeof composioInfoSchema>;
