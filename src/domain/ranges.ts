const MINUTES_PER_HOUR = 60;
const MINUTES_PER_WORK_DAY = 8 * MINUTES_PER_HOUR;
const BUSINESS_DAYS_PER_WEEK = 5;
const WEEKS_NOTE_FROM_DAYS = 20;

function span(low: number, high: number): string {
  return low === high ? `${low}` : `${low}-${high}`;
}

export class MinuteRange {
  constructor(
    readonly min: number,
    readonly max: number,
  ) {}

  static zero(): MinuteRange {
    return new MinuteRange(0, 0);
  }

  add(other: MinuteRange): MinuteRange {
    return new MinuteRange(this.min + other.min, this.max + other.max);
  }

  exceedsWorkDay(): boolean {
    return this.max > MINUTES_PER_WORK_DAY;
  }

  format(): string {
    if (this.max < MINUTES_PER_HOUR) {
      return `about ${span(this.min, this.max)} minutes`;
    }
    if (this.max > 2 * MINUTES_PER_WORK_DAY) {
      const days = (minutes: number) => Math.max(1, Math.round(minutes / MINUTES_PER_WORK_DAY));
      return `about ${span(days(this.min), days(this.max))} days of work`;
    }
    const hours = (minutes: number) => Math.max(0.5, Math.round((minutes / MINUTES_PER_HOUR) * 2) / 2);
    const unit = hours(this.max) === 1 ? "hour" : "hours";
    return `about ${span(hours(this.min), hours(this.max))} ${unit}`;
  }
}

export class BusinessDayRange {
  constructor(
    readonly min: number | null,
    readonly max: number | null,
  ) {}

  longest(): number | null {
    return this.max ?? this.min;
  }

  format(): string {
    const longest = this.longest();
    if (longest === null) {
      return "Not published";
    }
    const weeks = longest >= WEEKS_NOTE_FROM_DAYS ? ` (about ${Math.round(longest / BUSINESS_DAYS_PER_WEEK)} weeks)` : "";
    return `${this.days(longest)}${weeks}`;
  }

  private days(longest: number): string {
    if (this.max === null) {
      return `at least ${longest} business days`;
    }
    if (this.min === null) {
      return `up to ${longest} business days`;
    }
    return `${span(this.min, this.max)} business days`;
  }
}
