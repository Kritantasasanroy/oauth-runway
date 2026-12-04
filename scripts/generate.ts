import { parseArgs } from "node:util";
import { z } from "zod";
import { ToolkitCatalog } from "@/composio/catalog";
import { Guide } from "@/domain/guide";
import { Library } from "@/domain/library";
import { libraryGuides } from "@/guides/store";
import { mapWithLimit } from "@/investigation/concurrency";
import { Investigation } from "@/investigation/investigation";
import { runScript, scriptGateway } from "./environment";

runScript(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { missing: { type: "boolean", default: false }, concurrency: { type: "string", default: "3" } },
  });
  const concurrency = z.coerce.number().int().positive().parse(values.concurrency);
  const gateway = scriptGateway();
  const library = Library.fromContent();
  const store = libraryGuides();
  const slugs = values.missing
    ? (await Promise.all(library.apps.map(async ({ entry }) => ((await store.get(entry.slug)) ? null : entry.slug)))).filter(
        (slug) => slug !== null,
      )
    : positionals;
  if (slugs.length === 0) {
    throw new Error("Name at least one app, or pass --missing");
  }
  const catalog = ToolkitCatalog.fromSnapshot();
  const failed: string[] = [];
  await mapWithLimit(slugs, concurrency, async (slug) => {
    const investigation = new Investigation({ gateway, store, library, catalog, now: () => new Date() }, (event) => {
      if (event.type === "progress" && event.stage !== "read") {
        console.log(`${slug}: ${event.message}`);
      }
    });
    if ((await store.get(slug))?.status === "reviewed") {
      console.log(`${slug}: kept, it is reviewed by hand`);
      return;
    }
    try {
      const record = await investigation.run(slug, true);
      console.log(`${slug}: saved, ${new Guide(record).difficultyLabel()}, ${record.confidence} confidence, ${record.facts.length} facts`);
    } catch (error) {
      failed.push(slug);
      console.error(`${slug}: failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  if (failed.length > 0) {
    throw new Error(`${failed.length} failed: ${failed.join(" ")}`);
  }
});
