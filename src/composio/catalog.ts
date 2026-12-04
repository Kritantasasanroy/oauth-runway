import { z } from "zod";
import { compactName, registrableDomain } from "@/domain/app";
import snapshot from "../../content/composio-catalog.json";

export const catalogSchema = z.object({
  fetchedOn: z.iso.date(),
  index: z.array(z.object({ slug: z.string(), name: z.string(), appUrl: z.string().nullable() })),
});

export type CatalogEntry = z.infer<typeof catalogSchema>["index"][number];

function domainOf(address: string | null): string | null {
  return address !== null && URL.canParse(address) ? registrableDomain(new URL(address).hostname) : null;
}

export class ToolkitCatalog {
  constructor(private readonly entries: readonly CatalogEntry[]) {}

  static fromSnapshot(): ToolkitCatalog {
    return new ToolkitCatalog(catalogSchema.parse(snapshot).index);
  }

  byName(name: string): CatalogEntry | null {
    const wanted = compactName(name);
    return this.entries.find((entry) => compactName(entry.name) === wanted || compactName(entry.slug) === wanted) ?? null;
  }

  byHost(host: string): CatalogEntry | null {
    const domain = registrableDomain(host);
    const sharing = this.entries.filter((entry) => domainOf(entry.appUrl) === domain);
    const [first, ...others] = sharing;
    return others.length === 0 ? (first ?? null) : null;
  }
}
