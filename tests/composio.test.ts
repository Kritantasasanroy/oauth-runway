import { describe, expect, test } from "vitest";
import type { ToolkitDetails } from "@/composio/gateway";
import { modelCell, readCellOutput } from "@/composio/python";
import { toComposioInfo } from "@/composio/toolkit";

describe("model cell", () => {
  test("carries prompts into Python as one JSON string literal", () => {
    const cell = modelCell([{ id: "S1", prompt: 'Say "hi"\nthen {stop}' }]);

    const literal = cell.split("\n").find((line) => line.startsWith("REQUESTS = "))!;
    const json: string = JSON.parse(literal.slice("REQUESTS = json.loads(".length, -1));
    expect(JSON.parse(json)).toEqual([{ id: "S1", prompt: 'Say "hi"\nthen {stop}' }]);
  });

  test("reads the last result line from the output", () => {
    const stdout = 'warming up\nRUNWAY_RESULT [{"id":"S1","error":null,"content":"{}"}]\n';

    expect(readCellOutput(stdout)).toEqual([{ id: "S1", error: null, content: "{}" }]);
  });

  test("reports nothing when the cell printed no result", () => {
    expect(readCellOutput("Traceback (most recent call last)")).toBeNull();
  });
});

describe("toolkit details", () => {
  const field = { description: "", type: "string", required: true };
  const toolkit: ToolkitDetails = {
    name: "HubSpot",
    slug: "hubspot",
    meta: {},
    isLocalToolkit: false,
    composioManagedAuthSchemes: ["OAUTH2"],
    authConfigDetails: [
      {
        name: "hubspot_oauth",
        mode: "OAUTH2",
        fields: {
          authConfigCreation: {
            required: [{ ...field, name: "client_id", displayName: "Client id" }],
            optional: [{ ...field, name: "scopes", displayName: "Scopes", required: false, default: "oauth, tickets" }],
          },
          connectedAccountInitiation: { required: [], optional: [] },
        },
      },
    ],
  };

  test("keeps what a developer needs to set up an auth config", () => {
    expect(toComposioInfo(toolkit, null, "2026-12-04")).toMatchObject({
      managedOAuth: true,
      oauthSupported: true,
      requiredFields: [{ name: "client_id", label: "Client id" }],
      defaultScopes: ["oauth", "tickets"],
    });
  });

  test("says so when a toolkit has no OAuth", () => {
    const apiKeyOnly = { ...toolkit, composioManagedAuthSchemes: [], authConfigDetails: [] };

    expect(toComposioInfo(apiKeyOnly, null, "2026-12-04")).toMatchObject({ managedOAuth: false, oauthSupported: false });
  });
});
