import type { Difficulty } from "@/domain/rating";

const STYLES: Record<Difficulty, string> = {
  easy: "bg-[#ECFDF5] text-[#047857]",
  moderate: "bg-[#FFFBEB] text-[#92400E]",
  hard: "bg-[#FFF7ED] text-[#9A3412]",
  very_hard: "bg-[#FFF1F2] text-[#9F1239]",
};

const FILLED_BARS: Record<Difficulty, number> = { easy: 1, moderate: 2, hard: 3, very_hard: 4 };

export function DifficultyPill({ band, label, large = false }: { band: Difficulty | null; label: string; large?: boolean }) {
  const tone = band === null ? "bg-[#F5F5F4] text-[#44403C]" : STYLES[band];
  const size = large ? "px-4 py-1.5 text-base" : "px-2.5 py-0.5 text-xs";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ${tone} ${size}`}>
      {band !== null && (
        <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true">
          {[0, 1, 2, 3].map((bar) => (
            <rect
              key={bar}
              x={bar * 3.7}
              y={7 - bar * 2.2}
              width="2.6"
              height={3 + bar * 2.2}
              fill="currentColor"
              opacity={bar < FILLED_BARS[band] ? 1 : 0.25}
            />
          ))}
        </svg>
      )}
      {label}
    </span>
  );
}
