import { z } from "zod";

const RESULT_MARKER = "RUNWAY_RESULT ";
const MAX_PAGE_CHARS = 200_000;
const READER_AGENT = "OAuthRunway/1.0 (+https://github.com/Kritantasasanroy/oauth-runway)";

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

const FETCH_SCRIPT = String.raw`
import json, re, html, requests
from urllib.parse import urljoin
from concurrent.futures import ThreadPoolExecutor

def as_text(url, body):
    body = re.sub(r"(?is)<(script|style|svg|noscript|head)\b.*?</\1>", " ", body)
    def link(match):
        label = re.sub(r"(?s)<[^>]+>", " ", match.group(3))
        return " [" + label.strip() + "](" + urljoin(url, html.unescape(match.group(2))) + ") "
    body = re.sub(r"""(?is)<a\b[^>]*?\bhref=(["'])(?!#)(.*?)\1[^>]*>(.*?)</a>""", link, body)
    body = re.sub(r"(?i)</(p|div|li|h[1-6]|tr)>|<br\s*/?>", "\n", body)
    body = html.unescape(re.sub(r"(?s)<[^>]+>", " ", body))
    return re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t]+", " ", body)).strip()

def fetch(url):
    headers = {"User-Agent": AGENT, "Accept": "text/markdown, text/html;q=0.9, text/plain;q=0.8, */*;q=0.5"}
    try:
        reply = requests.get(url, timeout=20, headers=headers)
    except requests.RequestException as error:
        return {"url": url, "status": 0, "content": "", "error": str(error)[:200]}
    if reply.status_code != 200:
        return {"url": url, "status": reply.status_code, "content": "", "error": "status " + str(reply.status_code)}
    kind = reply.headers.get("content-type", "")
    text = as_text(url, reply.text) if "html" in kind else reply.text
    return {"url": url, "status": 200, "content": text[:LIMIT], "error": None}

with ThreadPoolExecutor(max_workers=8) as pool:
    pages = list(pool.map(fetch, URLS))
with open("/tmp/pages.json", "w") as handle:
    json.dump(pages, handle)
uploaded, problem = upload_local_file("/tmp/pages.json")
if problem:
    raise RuntimeError(problem)
print(MARKER + json.dumps({"url": uploaded["s3_url"]}))
`;

const pageSchema = z.object({ url: z.string(), status: z.number(), content: z.string(), error: z.string().nullable() });

export type FetchedPage = z.infer<typeof pageSchema>;

export const fetchedPagesSchema = z.array(pageSchema);

export function fetchCell(urls: readonly string[]): string {
  return [
    "import json",
    `URLS = json.loads(${JSON.stringify(JSON.stringify(urls))})`,
    `AGENT = ${JSON.stringify(READER_AGENT)}`,
    `LIMIT = ${MAX_PAGE_CHARS}`,
    `MARKER = ${JSON.stringify(RESULT_MARKER)}`,
    FETCH_SCRIPT,
  ].join("\n");
}

function resultLine(stdout: string): string | null {
  const line = stdout.split("\n").findLast((candidate) => candidate.startsWith(RESULT_MARKER));
  return line === undefined ? null : line.slice(RESULT_MARKER.length);
}

export function readCellOutput(stdout: string): ModelReply[] | null {
  const result = resultLine(stdout);
  return result === null ? null : z.array(replySchema).parse(JSON.parse(result));
}

export function readFetchOutput(stdout: string): string | null {
  const result = resultLine(stdout);
  return result === null ? null : z.object({ url: z.url({ protocol: /^https$/ }) }).parse(JSON.parse(result)).url;
}
