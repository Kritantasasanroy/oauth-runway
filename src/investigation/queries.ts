export interface SearchQuery {
  query: string;
  site: string | null;
}

const SITE_TEMPLATES = ["app review approval process requirements", "create OAuth app developer console"];

const PROVIDER_TEMPLATE = "OAuth app verification sensitive restricted scopes unverified app user cap";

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

const MAX_QUERIES = 10;

export function searchQueries(appName: string, provider: string, primaryDocDomain: string | null): SearchQuery[] {
  const open = TEMPLATES.map((template) => ({ query: `${appName} ${template}`, site: null }));
  const shared = provider === appName ? [] : [{ query: `${provider} ${PROVIDER_TEMPLATE} ${appName}`, site: null }];
  const onSite =
    primaryDocDomain === null
      ? []
      : SITE_TEMPLATES.map((template) => ({ query: `${appName} ${template}`, site: primaryDocDomain }));
  return [...open, ...shared, ...onSite].slice(0, MAX_QUERIES);
}
