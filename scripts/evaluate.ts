import { rm, writeFile } from "node:fs/promises";
import { ToolkitCatalog } from "@/composio/catalog";
import { Library } from "@/domain/library";
import type { GuideRecord } from "@/guides/schema";
import { DirectoryGuideStore, libraryGuides } from "@/guides/store";
import { mapWithLimit } from "@/investigation/concurrency";
import { compareGuides, evaluationSchema, totalMatches } from "@/investigation/evaluation";
import { Investigation } from "@/investigation/investigation";
import { runScript, scriptGateway } from "./environment";

const SCRATCH = ".data/evaluation";
const RUNS_AT_ONCE = 3;

runScript(async () => {
  const gateway = scriptGateway();
  const library = Library.fromContent();
  const catalog = ToolkitCatalog.fromSnapshot();
  const shipped = await Promise.all(library.apps.map((app) => libraryGuides().get(app.entry.slug)));
  const reviewed = shipped.filter((record): record is GuideRecord => record?.status === "reviewed");
  await rm(SCRATCH, { recursive: true, force: true });
  const store = new DirectoryGuideStore(SCRATCH);
  const failed: string[] = [];
  const rows = await mapWithLimit(reviewed, RUNS_AT_ONCE, async (expected) => {
    const investigation = new Investigation({ gateway, store, library, catalog, now: () => new Date() }, () => {});
    try {
      const row = compareGuides(expected, await investigation.run(expected.slug, true));
      console.log(`${row.slug}: gate ${row.agent.gate} (reviewed ${row.expected.gate}), band ${row.agent.band} (reviewed ${row.expected.band})`);
      return row;
    } catch (error) {
      failed.push(expected.slug);
      console.error(`${expected.slug}: failed: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  });
  const evaluation = evaluationSchema.parse({
    ranOn: new Date().toISOString().slice(0, 10),
    apps: rows.filter((row) => row !== null),
    failed,
  });
  await writeFile("content/evaluation.json", `${JSON.stringify(evaluation, null, 2)}\n`);
  for (const field of ["gate", "admin", "band", "wait", "milestones"] as const) {
    console.log(`${field}: ${totalMatches(evaluation.apps, field)} of ${evaluation.apps.length}`);
  }
});
