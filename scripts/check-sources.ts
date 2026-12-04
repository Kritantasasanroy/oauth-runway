import { Library } from "@/domain/library";
import { libraryGuides } from "@/guides/store";
import { missingQuotes } from "@/investigation/evidence";
import { PageReader } from "@/investigation/reading";
import { runScript, scriptGateway } from "./environment";

runScript(async () => {
  const reader = new PageReader(scriptGateway());
  const store = libraryGuides();
  const requested = process.argv.slice(2);
  const slugs = requested.length > 0 ? requested : Library.fromContent().apps.map((app) => app.entry.slug);
  let problems = 0;
  try {
    for (const slug of slugs) {
      const record = await store.get(slug);
      if (record === null && requested.length > 0) {
        problems += 1;
        console.log(`${slug}: there is no guide for it`);
      }
      if (record === null || (requested.length === 0 && record.status !== "reviewed")) {
        continue;
      }
      const missing = await missingQuotes(record, (url) => reader.read(url));
      problems += missing.length;
      console.log(`${slug}: ${record.facts.length - missing.length} of ${record.facts.length} quotes found`);
      for (const { fact, url, reason } of missing) {
        console.log(`  ${fact.id} ${url}: ${reason}\n    ${fact.quote}`);
      }
    }
  } finally {
    await reader.close();
  }
  if (problems > 0) {
    throw new Error(`${problems} problems found`);
  }
});
