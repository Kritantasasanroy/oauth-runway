import { writeFile } from "node:fs/promises";
import { z } from "zod";
import { catalogSchema, type CatalogEntry } from "@/composio/catalog";

const OAUTH_SCHEMES = ["OAUTH2", "OAUTH1", "DCR_OAUTH"];

const listingSchema = z.object({
  items: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      auth_schemes: z.array(z.string()).default([]),
      composio_managed_auth_schemes: z.array(z.string()).default([]),
      meta: z.object({ app_url: z.string().nullish() }),
    }),
  ),
  next_cursor: z.string().nullish(),
});

async function listToolkits(apiKey: string): Promise<CatalogEntry[]> {
  const entries: CatalogEntry[] = [];
  let pageToken: string | null = null;
  do {
    const query = new URLSearchParams({ limit: "1000" });
    if (pageToken !== null) {
      query.set("cursor", pageToken);
    }
    const response = await fetch(`https://backend.composio.dev/api/v3/toolkits?${query}`, {
      headers: { "x-api-key": apiKey },
    });
    if (!response.ok) {
      throw new Error(`Listing toolkits failed with status ${response.status}`);
    }
    const page = listingSchema.parse(await response.json());
    entries.push(
      ...page.items.map((item) => ({
        slug: item.slug,
        name: item.name,
        appUrl: item.meta.app_url || null,
        oauth: item.auth_schemes.some((scheme) => OAUTH_SCHEMES.includes(scheme)),
        managed: item.composio_managed_auth_schemes.length > 0,
      })),
    );
    pageToken = page.next_cursor ?? null;
  } while (pageToken !== null);
  return entries
    .filter((entry) => !entry.slug.endsWith("_mcp"))
    .sort((first, second) => first.slug.localeCompare(second.slug));
}

async function main(): Promise<void> {
  process.loadEnvFile(".env.local");
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    throw new Error("Set COMPOSIO_API_KEY in .env.local");
  }
  const snapshot = catalogSchema.parse({
    fetchedOn: new Date().toISOString().slice(0, 10),
    index: await listToolkits(apiKey),
  });
  const rows = snapshot.index.map((entry) => `    ${JSON.stringify(entry)}`).join(",\n");
  await writeFile("content/composio-catalog.json", `{\n  "fetchedOn": "${snapshot.fetchedOn}",\n  "index": [\n${rows}\n  ]\n}\n`);
  console.log(`Saved ${snapshot.index.length} toolkits`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
