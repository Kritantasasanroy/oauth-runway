import { z } from "zod";

export const CATEGORIES = [
  "Email & calendar",
  "Files & docs",
  "Chat & meetings",
  "Productivity",
  "Project management",
  "Design",
  "Developer tools",
  "CRM & sales",
  "Support",
  "Marketing & ads",
  "Payments & finance",
  "HR & recruiting",
  "Commerce",
  "Social & content",
  "Data & analytics",
  "Health",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = 60;

const SECOND_LEVEL_LABELS = new Set(["ac", "co", "com", "edu", "gov", "net", "or", "org"]);
const SHARED_HOSTS = new Set([
  "appspot.com",
  "azurewebsites.net",
  "github.io",
  "gitlab.io",
  "herokuapp.com",
  "netlify.app",
  "pages.dev",
  "vercel.app",
  "web.app",
]);
const HOST_LIKE = /^([a-z]+:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}\.?([/:?#].*)?$/;

export function hostFromQuery(query: string): string | null {
  const text = query.trim().toLowerCase();
  if (!HOST_LIKE.test(text)) {
    return null;
  }
  const address = text.includes("://") ? text : `https://${text}`;
  if (!URL.canParse(address)) {
    return null;
  }
  return new URL(address).hostname.replace(/^www\./, "").replace(/\.$/, "");
}

export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/^www\./, "").split(".");
  const [second = "", top = ""] = labels.slice(-2);
  const countrySuffix = top.length === 2 && SECOND_LEVEL_LABELS.has(second);
  const size = countrySuffix || SHARED_HOSTS.has(`${second}.${top}`) ? 3 : 2;
  return labels.slice(-size).join(".");
}

export function compactName(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export const appEntrySchema = z.object({
  slug: z.string().max(SLUG_MAX_LENGTH).regex(SLUG_PATTERN),
  name: z.string().min(1),
  provider: z.string().min(1),
  category: z.enum(CATEGORIES),
  website: z.url({ protocol: /^https$/ }),
  aliases: z.array(z.string()),
  docDomains: z.array(z.string()).min(1),
  docPages: z.array(z.url({ protocol: /^https$/ })).default([]),
  composioToolkit: z.string().nullable(),
  composioGuide: z.url({ protocol: /^https$/ }).nullable(),
});

export type AppEntry = z.infer<typeof appEntrySchema>;

export class App {
  constructor(readonly entry: AppEntry) {}

  host(): string {
    return new URL(this.entry.website).hostname.replace(/^www\./, "");
  }

  isCalled(name: string): boolean {
    const wanted = name.trim().toLowerCase();
    const { slug, name: ownName, aliases } = this.entry;
    return [slug, ownName, ...aliases].some((label) => label.toLowerCase() === wanted);
  }
}
