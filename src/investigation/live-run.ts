import { ToolkitCatalog } from "@/composio/catalog";
import { gatewayFromEnvironment } from "@/composio/gateway";
import { Library } from "@/domain/library";
import { guideStoreFromEnvironment } from "@/guides/store";
import { InvestigationError, type RunEvent } from "./events";
import { Investigation } from "./investigation";

function failureOf(error: unknown): RunEvent {
  if (error instanceof InvestigationError) {
    return { type: "failed", stage: error.stage, message: error.message };
  }
  return { type: "failed", stage: "identify", message: "Something went wrong on my side. Try again." };
}

export async function liveRun(query: string, force: boolean, emit: (event: RunEvent) => void): Promise<void> {
  try {
    const investigation = new Investigation(
      {
        gateway: gatewayFromEnvironment(),
        store: guideStoreFromEnvironment(),
        library: Library.fromContent(),
        catalog: ToolkitCatalog.fromSnapshot(),
        now: () => new Date(),
      },
      emit,
    );
    await investigation.run(query, force);
  } catch (error) {
    console.error(`Run for "${query}" failed`, error);
    emit(failureOf(error));
  }
}
