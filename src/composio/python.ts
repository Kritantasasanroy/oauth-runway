import { z } from "zod";

const RESULT_MARKER = "RUNWAY_RESULT ";

export interface ModelRequest {
  id: string;
  prompt: string;
}

const replySchema = z.object({ id: z.string(), error: z.string().nullable(), content: z.string().nullable() });

export type ModelReply = z.infer<typeof replySchema>;

export function modelCell(requests: ModelRequest[]): string {
  const literal = JSON.stringify(JSON.stringify(requests));
  return [
    "import json",
    "from concurrent.futures import ThreadPoolExecutor",
    `REQUESTS = json.loads(${literal})`,
    "def one(request):",
    '    content, error = invoke_llm(request["prompt"])',
    '    return {"id": request["id"], "error": str(error)[:300] if error else None, "content": None if error else content}',
    "with ThreadPoolExecutor(max_workers=len(REQUESTS)) as pool:",
    "    replies = list(pool.map(one, REQUESTS))",
    `print("${RESULT_MARKER}" + json.dumps(replies))`,
  ].join("\n");
}

export function readCellOutput(stdout: string): ModelReply[] | null {
  const line = stdout.split("\n").findLast((candidate) => candidate.startsWith(RESULT_MARKER));
  return line === undefined ? null : z.array(replySchema).parse(JSON.parse(line.slice(RESULT_MARKER.length)));
}
