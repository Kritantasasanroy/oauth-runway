const HOUR_MS = 3_600_000;

export class HourlyLimit {
  private readonly recent = new Map<string, number[]>();

  constructor(private readonly perHour: number) {}

  allow(client: string, now: number): boolean {
    this.forgetExpired(now);
    const kept = this.recent.get(client) ?? [];
    const allowed = kept.length < this.perHour;
    this.recent.set(client, allowed ? [...kept, now] : kept);
    return allowed;
  }

  get tracked(): number {
    return this.recent.size;
  }

  private forgetExpired(now: number): void {
    for (const [client, times] of this.recent) {
      const kept = times.filter((time) => now - time < HOUR_MS);
      if (kept.length === 0) {
        this.recent.delete(client);
      } else {
        this.recent.set(client, kept);
      }
    }
  }
}

export function clientAddress(headers: Headers): string {
  // Vercel sets x-real-ip itself; a visitor cannot choose it, unlike entries in x-forwarded-for.
  return headers.get("x-real-ip") ?? "local";
}
