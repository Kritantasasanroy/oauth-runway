import { liveRun, runKey } from "@/investigation/live-run";
import { clientAddress, HourlyLimit } from "@/investigation/rate-limit";
import { runRequestSchema } from "@/investigation/request";
import { SharedRuns } from "@/investigation/shared-runs";

export const maxDuration = 300;

const RUNS_PER_HOUR = 6;

const runs = new SharedRuns();
const limit = new HourlyLimit(RUNS_PER_HOUR);

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status });
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}

export async function POST(request: Request): Promise<Response> {
  const parsed = runRequestSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return refuse(400, parsed.error.issues[0]?.message ?? "Send a query.");
  }
  if (!process.env.COMPOSIO_API_KEY) {
    return refuse(500, "Live generation is not configured.");
  }
  const { query, force } = parsed.data;
  const key = `${runKey(query)}|${force}`;
  if (!runs.isRunning(key) && !limit.allow(clientAddress(request.headers), Date.now())) {
    return refuse(429, "You've started several runs this hour. Please try again later.");
  }
  return new Response(
    runs.join(key, (emit) => liveRun(query, force, emit)),
    { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } },
  );
}
