import { gatewayFromEnvironment, type LiveComposioGateway } from "@/composio/gateway";

export function scriptApiKey(): string {
  process.loadEnvFile(".env.local");
  const apiKey = process.env.COMPOSIO_API_KEY;
  if (!apiKey) {
    throw new Error("Set COMPOSIO_API_KEY in .env.local");
  }
  return apiKey;
}

export function scriptGateway(): LiveComposioGateway {
  process.loadEnvFile(".env.local");
  return gatewayFromEnvironment();
}

export function runScript(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
