export function parseModelJson(content: string): unknown {
  return JSON.parse(content.slice(content.indexOf("{"), content.lastIndexOf("}") + 1));
}
