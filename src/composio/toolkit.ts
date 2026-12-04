import type { ComposioInfo } from "@/guides/schema";
import type { ToolkitDetails } from "./gateway";

export const REDIRECT_URI = "https://backend.composio.dev/api/v3/toolkits/auth/callback";
const OAUTH_MODES = ["OAUTH2", "DCR_OAUTH"];

export function toComposioInfo(toolkit: ToolkitDetails, composioGuide: string | null, checkedOn: string): ComposioInfo {
  const details = toolkit.authConfigDetails ?? [];
  const fields = details.find((detail) => detail.mode === "OAUTH2")?.fields.authConfigCreation;
  const scopes = fields?.optional.find((field) => field.name === "scopes")?.default ?? "";
  return {
    toolkit: toolkit.slug,
    managedOAuth: toolkit.composioManagedAuthSchemes?.includes("OAUTH2") ?? false,
    oauthSupported: details.some((detail) => OAUTH_MODES.includes(detail.mode)),
    requiredFields: (fields?.required ?? []).map((field) => ({ name: field.name, label: field.displayName })),
    defaultScopes: scopes
      .split(",")
      .map((scope) => scope.trim())
      .filter((scope) => scope !== ""),
    redirectUri: REDIRECT_URI,
    composioGuide,
    checkedOn,
  };
}
