import type { GuideRecord } from "@/guides/schema";
import { RedirectUri } from "./redirect-uri";

const MANAGED_VS_OWN = "https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app";
const LINK = "text-accent underline";
const RESTRICTED_SCOPES = new Set(["https://mail.google.com/"]);

export function ComposioPanel({ record }: { record: GuideRecord }) {
  const { composio, name } = record;
  return (
    <section id="composio" aria-labelledby="composio-heading" className="mt-10 rounded-lg border border-line bg-surface p-5">
      <h2 id="composio-heading" className="text-xl font-semibold">
        While you wait: connect it through Composio
      </h2>
      {composio === null ? (
        <p className="mt-3 text-sm">
          {record.composioToolkit === null
            ? `Composio doesn't have a toolkit for ${name} yet.`
            : `I couldn't read Composio's details for ${name} when writing this guide.`}
        </p>
      ) : (
        <div className="mt-3 space-y-4 text-sm">
          {composio.managedOAuth ? (
            <p>
              Composio already runs an OAuth app for {name}. You can connect real users through it today and move to your own
              app once it&apos;s approved. Users reconnect once when you switch.{" "}
              <a href={MANAGED_VS_OWN} className={LINK}>
                Managed or your own app?
              </a>
            </p>
          ) : (
            <p>Composio has a {name} toolkit but no managed OAuth app for it, so you bring your own credentials.</p>
          )}
          {composio.oauthSupported ? (
            <div>
              <h3 className="font-semibold">Using your own app with Composio</h3>
              <p className="mt-1">Fields it asks for: {composio.requiredFields.map((field) => field.label).join(", ") || "none"}</p>
              <p className="mt-2">Redirect URI to register with {record.provider}:</p>
              <RedirectUri uri={composio.redirectUri} />
              <p className="mt-1 text-muted">
                Composio&apos;s form may prefill an older v1 address. Whichever you register, both sides must match exactly.
              </p>
              {composio.defaultScopes.length > 0 && (
                <details className="mt-3">
                  <summary className="cursor-pointer">Default scopes ({composio.defaultScopes.length})</summary>
                  <ul className="mt-2 break-all font-mono text-xs">
                    {composio.defaultScopes.map((scope) => (
                      <li key={scope}>
                        {scope}
                        {RESTRICTED_SCOPES.has(scope) && <strong className="ml-2 text-[#9F1239]">restricted by Google</strong>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          ) : (
            <p>The Composio toolkit does not use a user-facing OAuth app.</p>
          )}
          {composio.composioGuide !== null && (
            <p>
              <a href={composio.composioGuide} className={LINK}>
                Composio&apos;s credential setup page for {name}
              </a>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
