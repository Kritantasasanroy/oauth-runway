import { z } from "zod";
import { FACT_TOPICS } from "@/domain/guide";
import { Library } from "@/domain/library";
import { libraryGuides } from "@/guides/store";
import { addFact } from "@/investigation/evidence";
import { PageReader } from "@/investigation/reading";
import { runScript, scriptGateway } from "./environment";

const argumentsSchema = z.tuple([z.string(), z.url(), z.enum(FACT_TOPICS), z.string(), z.string()]);

runScript(async () => {
  const [slug, url, topic, quote, text] = argumentsSchema.parse(process.argv.slice(2));
  const gateway = scriptGateway();
  const store = libraryGuides();
  const record = await store.get(slug);
  if (record === null) {
    throw new Error(`There is no guide for "${slug}"`);
  }
  const docDomains = Library.fromContent().bySlug(slug)?.entry.docDomains ?? [];
  const reader = new PageReader(gateway);
  let page: string;
  try {
    page = await reader.read(url);
  } finally {
    await reader.close();
  }
  const updated = addFact(record, { url, topic, quote, text }, page, docDomains);
  await store.put(updated);
  console.log(`Added ${updated.facts.at(-1)?.id} to ${slug}`);
});
