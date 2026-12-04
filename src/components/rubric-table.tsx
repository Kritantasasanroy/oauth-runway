import { ADMIN_APPROVALS, ADMIN_RULES, FLAG_RULES, GATE_RULES, PROVIDER_GATES, WAIT_RULES } from "@/domain/approval";
import { DIFFICULTY_BANDS, LONG_SETUP_RULE } from "@/domain/rating";

const ROWS = [
  ...PROVIDER_GATES.map((gate) => ({ input: "Provider review", ...GATE_RULES[gate] })),
  ...ADMIN_APPROVALS.map((admin) => ({ input: "Each customer's admin", ...ADMIN_RULES[admin] })),
  ...FLAG_RULES.map((rule) => ({ input: "Requirement", label: rule.label, points: rule.points })),
  ...[...WAIT_RULES].reverse().map((rule) => ({
    input: "Longest stated wait",
    label: `Over ${rule.overDays} business days`,
    points: rule.points,
  })),
  { input: "Hands-on effort", label: LONG_SETUP_RULE.label, points: LONG_SETUP_RULE.points },
];

export function RubricTable() {
  const bands = [...DIFFICULTY_BANDS].reverse();
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th className="py-2 pr-4 font-medium">Input</th>
              <th className="py-2 pr-4 font-medium">Value</th>
              <th className="py-2 font-medium">Points</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {ROWS.map((row) => (
              <tr key={`${row.input}-${row.label}`}>
                <td className="py-1.5 pr-4 text-muted">{row.input}</td>
                <td className="py-1.5 pr-4">{row.label}</td>
                <td className="py-1.5 tabular-nums">{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm">
        {bands.map((band, index) => {
          const next = bands[index + 1];
          const range = next === undefined ? `${band.fromScore} or more` : `${band.fromScore} to ${next.fromScore - 1}`;
          return `${band.label}: ${range} points. `;
        })}
      </p>
    </>
  );
}
