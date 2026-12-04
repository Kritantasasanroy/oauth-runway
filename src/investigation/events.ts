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
