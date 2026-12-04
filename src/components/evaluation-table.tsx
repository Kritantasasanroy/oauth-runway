import Link from "next/link";
import { GATE_RULES } from "@/domain/approval";
import { readableDate } from "@/domain/dates";
import { totalMatches, type Evaluation, type EvaluationRow } from "@/investigation/evaluation";

function Cell({ agrees, expected, agent }: { agrees: boolean; expected: string; agent: string }) {
  return (
    <td className="py-2 pr-4 align-top">
      <span aria-label={agrees ? "match" : "miss"}>{agrees ? "✓" : "✗"}</span> {expected}
      {!agrees && <span className="block text-muted">agent: {agent}</span>}
    </td>
  );
}

function band(row: EvaluationRow["expected"]): string {
  return (row.band ?? "no oauth").replace("_", " ");
}

export function EvaluationTable({ evaluation }: { evaluation: Evaluation }) {
  const count = evaluation.apps.length;
  const total = (field: "gate" | "admin" | "band" | "wait") => `${totalMatches(evaluation.apps, field)} of ${count}`;
  return (
    <>
      <p>
        Run on {readableDate(evaluation.ranOn)}. Provider review matched on {total("gate")} apps, admin approval on{" "}
        {total("admin")}, wait on {total("wait")} and difficulty on {total("band")}.
        {evaluation.failed.length > 0 && ` Runs that failed: ${evaluation.failed.join(", ")}.`}
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th className="py-2 pr-4 font-medium">App</th>
              <th className="py-2 pr-4 font-medium">Provider review</th>
              <th className="py-2 pr-4 font-medium">Admin approval</th>
              <th className="py-2 pr-4 font-medium">Wait</th>
              <th className="py-2 font-medium">Difficulty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line border-t border-line">
            {evaluation.apps.map((row) => (
              <tr key={row.slug}>
                <td className="py-2 pr-4 align-top">
                  <Link href={`/apps/${row.slug}`} className="text-accent underline">
                    {row.name}
                  </Link>
                </td>
                <Cell agrees={row.matches.gate} expected={GATE_RULES[row.expected.gate].label} agent={GATE_RULES[row.agent.gate].label} />
                <Cell agrees={row.matches.admin} expected={row.expected.admin} agent={row.agent.admin} />
                <Cell agrees={row.matches.wait} expected={row.expected.wait} agent={row.agent.wait} />
                <Cell agrees={row.matches.band} expected={band(row.expected)} agent={band(row.agent)} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
