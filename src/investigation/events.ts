export const STAGES = ["identify", "search", "read", "extract", "verify", "draft", "rate", "save"] as const;

export type Stage = (typeof STAGES)[number];

export type RunEvent =
  | { type: "stage"; stage: Stage; message: string }
  | { type: "progress"; stage: Stage; message: string }
  | { type: "done"; slug: string }
  | { type: "failed"; stage: Stage; message: string };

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
