import { describe, expect, test } from "vitest";
import { BusinessDayRange, MinuteRange } from "@/domain/ranges";

describe("hands-on effort", () => {
  test.each([
    [30, 45, "about 30-45 minutes"],
    [40, 60, "about 0.5-1 hour"],
    [95, 175, "about 1.5-3 hours"],
    [120, 120, "about 2 hours"],
    [960, 1440, "about 2-3 days of work"],
  ])("formats %i to %i minutes", (min, max, text) => {
    expect(new MinuteRange(min, max).format()).toBe(text);
  });

  test("adds ranges end to end", () => {
    const total = MinuteRange.zero().add(new MinuteRange(10, 20)).add(new MinuteRange(5, 15));

    expect([total.min, total.max]).toEqual([15, 35]);
  });
});

describe("review wait", () => {
  test.each([
    [null, null, "Not published"],
    [5, 5, "5 business days"],
    [5, 10, "5-10 business days"],
    [null, 10, "up to 10 business days"],
    [10, null, "at least 10 business days"],
    [null, 60, "up to 60 business days (about 12 weeks)"],
    [5, 21, "5-21 business days (about 4 weeks)"],
  ])("formats %s to %s days", (min, max, text) => {
    expect(new BusinessDayRange(min, max).format()).toBe(text);
  });
});
