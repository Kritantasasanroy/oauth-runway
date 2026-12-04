import { gatewayFromEnvironment, type LiveComposioGateway } from "@/composio/gateway";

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
