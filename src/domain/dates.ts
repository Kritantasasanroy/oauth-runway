const READABLE = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function readableDate(isoDate: string): string {
  return READABLE.format(new Date(`${isoDate}T00:00:00Z`));
}
