const HOUR_MS = 3_600_000;

export class HourlyLimit {
  private readonly recent = new Map<string, number[]>();

  constructor(private readonly perHour: number) {}

  allow(client: string, now: number): boolean {
    const kept = (this.recent.get(client) ?? []).filter((time) => now - time < HOUR_MS);
    const allowed = kept.length < this.perHour;
    this.recent.set(client, allowed ? [...kept, now] : kept);
    return allowed;
  }
}
