import { z } from "zod";
import { ADMIN_APPROVALS, PROVIDER_GATES } from "@/domain/approval";
import { PHASES } from "@/domain/guide";
import { guideRecordSchema, linkAllowed, type GuideRecord } from "@/guides/schema";
import type { FactSheet } from "./facts";
import { parseModelJson } from "./model-json";

const HIGH_CONFIDENCE_SOURCES = 4;
const MEDIUM_CONFIDENCE_SOURCES = 2;

const cited = z.array(z.string()).default([]);
const optionalUrl = z.string().nullish();
const claims = z.array(z.object({ text: z.string(), facts: cited })).default([]);
const days = z.number().int().nullable().default(null);

const draftSchema = z.object({
  oauth: z.enum(["offered", "not_offered", "unclear"]),
  summary: z.string(),
  assumes: z.string().default(""),
  gate: z.enum(PROVIDER_GATES),
  gate_facts: cited,
  admin: z.enum(ADMIN_APPROVALS),
  admin_facts: cited,
  flags: z.object({
    business_verification: z.boolean(),
    fee_or_paid_plan: z.boolean(),
    demo_video: z.boolean(),
    verified_domain: z.boolean(),
  }),
  flag_facts: cited,
  wait: z.object({ min_business_days: days, max_business_days: days, note: z.string().default(""), facts: cited }),
  milestones: claims,
  before_approval: claims,
  phases: z
    .array(
      z.object({
        phase: z.enum(PHASES),
        steps: z.array(
          z.object({
            title: z.string(),
            detail: z.string(),
            link: optionalUrl,
            minutes_min: z.number().int(),
            minutes_max: z.number().int(),
            facts: cited,
          }),
        ),
      }),
    )
    .default([]),
  review_needs: claims,
  blockers: z
    .array(z.object({ title: z.string(), symptom: z.string(), fix: z.string(), contact: optionalUrl, facts: cited }))
    .default([]),
  paths: z.array(z.object({ label: z.string(), when: z.string(), difference: z.string(), facts: cited })).default([]),
  contacts: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
});

type ModelDraft = z.infer<typeof draftSchema>;

export type AppIdentity = Pick<
  GuideRecord,
  "slug" | "name" | "provider" | "website" | "category" | "composioToolkit"
>;

export class DraftError extends Error {
  override name = "DraftError";

  constructor(readonly problems: string[]) {
    super(`The draft failed ${problems.length} checks`);
  }
}

function problemsOf(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.join(".")} ${issue.message}`);
}

function parseDraft(content: string): ModelDraft {
  let json: unknown;
  try {
    json = parseModelJson(content);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    throw new DraftError([`The reply is not valid JSON: ${error.message}`]);
  }
  const parsed = draftSchema.safeParse(json);
  if (!parsed.success) {
    throw new DraftError(problemsOf(parsed.error));
  }
  return parsed.data;
}

function onlyKnown(ids: string[], known: ReadonlySet<string>): string[] {
  return ids.filter((id) => known.has(id));
}

function supported<Item extends { facts: string[] }>(items: Item[], known: ReadonlySet<string>): Item[] {
  return items.map((item) => ({ ...item, facts: onlyKnown(item.facts, known) })).filter((item) => item.facts.length > 0);
}

function checklist(draft: ModelDraft, known: ReadonlySet<string>) {
  let count = 0;
  return PHASES.map((phase) => ({
    phase,
    steps: supported(
      draft.phases.filter((entry) => entry.phase === phase).flatMap((entry) => entry.steps),
      known,
    ).map(({ title, detail, link, minutes_min, minutes_max, facts }) => ({
      id: `s${(count += 1)}`,
      title,
      detail,
      link: link ?? null,
      minutes: { min: minutes_min, max: minutes_max },
      facts,
    })),
  })).filter((entry) => entry.steps.length > 0);
}

function confidenceOf(sources: GuideRecord["sources"], gateSources: GuideRecord["sources"]): GuideRecord["confidence"] {
  const official = sources.filter((source) => source.official).length;
  if (official >= HIGH_CONFIDENCE_SOURCES && gateSources.every((source) => source.official)) {
    return "high";
  }
  return official >= MEDIUM_CONFIDENCE_SOURCES ? "medium" : "low";
}

type Sections = Pick<GuideRecord, "beforeApproval" | "phases" | "reviewNeeds" | "blockers" | "paths">;
type Evidence = Pick<GuideRecord, "facts" | "sources">;

function citedEvidence(sheet: FactSheet, approval: GuideRecord["approval"], sections: Sections): Evidence {
  const items = [
    ...approval.milestones,
    ...sections.beforeApproval,
    ...sections.phases.flatMap((entry) => entry.steps),
    ...sections.reviewNeeds,
    ...sections.blockers,
    ...sections.paths,
  ];
  const used = new Set(
    [approval.gateFacts, approval.adminFacts, approval.flagFacts, approval.wait.facts, ...items.map((item) => item.facts)].flat(),
  );
  const facts = sheet.facts.filter((fact) => used.has(fact.id));
  return { facts, sources: sheet.sources.filter((source) => facts.some((fact) => fact.sourceId === source.id)) };
}

function withAllowedLinks(sections: Sections, contacts: GuideRecord["contacts"], evidence: Evidence) {
  const allowed = (link: string | null) => (link !== null && linkAllowed(link, evidence) ? link : null);
  return {
    ...sections,
    phases: sections.phases.map((entry) => ({
      ...entry,
      steps: entry.steps.map((step) => ({ ...step, link: allowed(step.link) })),
    })),
    blockers: sections.blockers.map((blocker) => ({ ...blocker, contact: allowed(blocker.contact) })),
    contacts: contacts.filter((contact) => allowed(contact.url) !== null),
  };
}

export function assembleGuide(content: string, app: AppIdentity, sheet: FactSheet, checkedOn: string): GuideRecord {
  const draft = parseDraft(content);
  const known = new Set(sheet.facts.map((fact) => fact.id));
  const approval: GuideRecord["approval"] = {
    gate: draft.gate,
    gateFacts: onlyKnown(draft.gate_facts, known),
    admin: draft.admin,
    adminFacts: onlyKnown(draft.admin_facts, known),
    flags: {
      businessVerification: draft.flags.business_verification,
      feeOrPaidPlan: draft.flags.fee_or_paid_plan,
      demoVideo: draft.flags.demo_video,
      verifiedDomain: draft.flags.verified_domain,
    },
    flagFacts: onlyKnown(draft.flag_facts, known),
    wait: {
      minBusinessDays: draft.wait.min_business_days,
      maxBusinessDays: draft.wait.max_business_days,
      note: draft.wait.note,
      facts: onlyKnown(draft.wait.facts, known),
    },
    milestones: supported(draft.milestones, known),
  };
  const sections = {
    beforeApproval: supported(draft.before_approval, known),
    phases: checklist(draft, known),
    reviewNeeds: supported(draft.review_needs, known),
    blockers: supported(draft.blockers, known).map((blocker) => ({ ...blocker, contact: blocker.contact ?? null })),
    paths: supported(draft.paths, known),
  };
  const evidence = citedEvidence(sheet, approval, sections);
  const { facts, sources } = evidence;
  const gateSources = sources.filter((source) =>
    facts.some((fact) => fact.sourceId === source.id && approval.gateFacts.includes(fact.id)),
  );
  const record: GuideRecord = {
    ...app,
    schemaVersion: 1,
    status: "generated",
    checkedOn,
    oauth: draft.oauth,
    confidence: confidenceOf(sources, gateSources),
    summary: draft.summary,
    assumes: draft.assumes,
    approval,
    ...withAllowedLinks(sections, draft.contacts, evidence),
    ...evidence,
    composio: null,
  };
  const checked = guideRecordSchema.safeParse(record);
  if (!checked.success) {
    throw new DraftError(problemsOf(checked.error));
  }
  return checked.data;
}
