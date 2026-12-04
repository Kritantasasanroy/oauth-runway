import type { ToolkitCatalog } from "@/composio/catalog";
import { hostFromQuery, registrableDomain, SLUG_MAX_LENGTH, type Category } from "@/domain/app";
import type { Library } from "@/domain/library";
import { InvestigationError } from "./events";

export interface Subject {
  slug: string;
  name: string;
  provider: string;
  website: string | null;
  category: Category | null;
  docDomains: string[];
  docPages: string[];
  composioToolkit: string | null;
  composioGuide: string | null;
  inLibrary: boolean;
}

function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/^-+|-+$/g, "");
}

function titleCase(text: string): string {
  return text.replace(/(^|\s)([a-z])/g, (_match, space: string, letter: string) => `${space}${letter.toUpperCase()}`);
}

function httpsOrNull(address: string | null): string | null {
  return address !== null && address.startsWith("https://") && URL.canParse(address) ? address : null;
}

function unclaimed(slug: string, library: Library): string {
  return library.bySlug(slug) === null ? slug : `${slug.slice(0, SLUG_MAX_LENGTH - 4)}-web`;
}

export function identify(query: string, library: Library, catalog: ToolkitCatalog): Subject {
  const app = library.find(query);
  if (app !== null) {
    return { ...app.entry, inLibrary: true };
  }
  const host = hostFromQuery(query);
  const toolkit = host === null ? catalog.byName(query) : catalog.byHost(host);
  const domain = host === null ? null : registrableDomain(host);
  const name = toolkit?.name ?? titleCase(domain === null ? query.trim() : domain.split(".")[0]!);
  const website = httpsOrNull(toolkit?.appUrl ?? (host === null ? null : `https://${host}`));
  // An address nobody vouches for gets its own page, named after the whole domain, so a lookalike
  // site can never write over the guide of the app it imitates.
  const slug = unclaimed(slugOf(toolkit === null && domain !== null ? domain : name), library);
  if (slug === "") {
    throw new InvestigationError("identify", `I couldn't find an app called "${query}". Try its website address.`);
  }
  return {
    slug,
    name,
    provider: name,
    website,
    category: null,
    docDomains: website === null ? [] : [registrableDomain(new URL(website).hostname)],
    docPages: [],
    composioToolkit: toolkit?.slug ?? null,
    composioGuide: null,
    inLibrary: false,
  };
}
