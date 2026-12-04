import { z } from "zod";

export const STAGES = ["identify", "search", "read", "extract", "verify", "draft", "rate", "save"] as const;

export type Stage = (typeof STAGES)[number];

const stage = z.enum(STAGES);

export const runEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("stage"), stage, message: z.string() }),
  z.object({ type: z.literal("progress"), stage, message: z.string() }),
  z.object({ type: z.literal("done"), slug: z.string() }),
  z.object({ type: z.literal("failed"), stage, message: z.string() }),
]);

export type RunEvent = z.infer<typeof runEventSchema>;

export function takeLines(buffered: string): { lines: string[]; rest: string } {
  const end = buffered.lastIndexOf("\n") + 1;
  return { lines: buffered.slice(0, end).split("\n").filter(Boolean), rest: buffered.slice(end) };
}

const refusalSchema = z.object({ error: z.string() });

export function refusalMessage(body: string, status: number): string {
  const fallback = `The request failed with status ${status}.`;
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return fallback;
    }
    throw error;
  }
  const refusal = refusalSchema.safeParse(json);
  return refusal.success ? refusal.data.error : fallback;
}

export class InvestigationError extends Error {
  override name = "InvestigationError";

  constructor(
    readonly stage: Stage,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}
