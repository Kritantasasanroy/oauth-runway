import type { ApprovalProfile, ScoredRule } from "./approval";
import type { MinuteRange } from "./ranges";

const EASY_BAND = { band: "easy", label: "Easy", fromScore: 0 } as const;

const HARDER_BANDS = [
  { band: "very_hard", label: "Very hard", fromScore: 6 },
  { band: "hard", label: "Hard", fromScore: 4 },
  { band: "moderate", label: "Moderate", fromScore: 2 },
] as const;

export const DIFFICULTY_BANDS = [...HARDER_BANDS, EASY_BAND] as const;

export type Difficulty = (typeof DIFFICULTY_BANDS)[number]["band"];

export const LONG_SETUP_RULE: ScoredRule = { label: "Hands-on setup can take more than a working day", points: 1 };

export class Rating {
  private constructor(readonly reasons: ScoredRule[]) {}

  static of(approval: ApprovalProfile, effort: MinuteRange): Rating {
    const longSetup = effort.exceedsWorkDay() ? [LONG_SETUP_RULE] : [];
    return new Rating([...approval.scoredRules(), ...longSetup]);
  }

  get score(): number {
    return this.reasons.reduce((total, reason) => total + reason.points, 0);
  }

  get band(): Difficulty {
    return this.bandRule().band;
  }

  get label(): string {
    return this.bandRule().label;
  }

  private bandRule(): (typeof DIFFICULTY_BANDS)[number] {
    return HARDER_BANDS.find((rule) => this.score >= rule.fromScore) ?? EASY_BAND;
  }
}
