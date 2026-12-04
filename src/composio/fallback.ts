const LIMIT_REACHED = /quota|rate limit/i;
const PUBLIC_PAUSE_MS = 15 * 60_000;

export function isLimitError(error: unknown): boolean {
  return LIMIT_REACHED.test(error instanceof Error ? error.message : String(error));
}

export class PublicFirst {
  private publicSpentUntil = 0;

  constructor(private readonly now: () => number = Date.now) {}

  async run<Result>(publicCall: () => Promise<Result>, accountCall: () => Promise<Result>): Promise<Result> {
    if (this.now() < this.publicSpentUntil) {
      return accountCall();
    }
    try {
      return await publicCall();
    } catch (limit) {
      if (!isLimitError(limit)) {
        throw limit;
      }
      this.publicSpentUntil = this.now() + PUBLIC_PAUSE_MS;
      try {
        return await accountCall();
      } catch (cause) {
        // Report the limit, which explains the outage; the account failure travels with it for the logs.
        throw new Error(limit instanceof Error ? limit.message : String(limit), { cause });
      }
    }
  }
}
