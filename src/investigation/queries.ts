export interface SearchQuery {
  query: string;
  site: string | null;
}

const SITE_TEMPLATES = ["create OAuth app developer console", "app review approval process requirements"];

const TEMPLATES = [
  "create OAuth app developer console",
  "OAuth authorization redirect URI scopes",
  "app review approval process requirements",
  "marketplace app listing requirements review time",
  "limits for unverified unlisted unapproved apps users installs rate limits",
  "API access partner program business verification",
  "developer changelog OAuth app policy change 2025 2026",
  "app review how long rejected reasons",
];

export function searchQueries(appName: string, primaryDocDomain: string | null): SearchQuery[] {
  const open = TEMPLATES.map((template) => ({ query: `${appName} ${template}`, site: null }));
  if (primaryDocDomain === null) {
    return open;
  }
  return [...open, ...SITE_TEMPLATES.map((template) => ({ query: `${appName} ${template}`, site: primaryDocDomain }))];
}
