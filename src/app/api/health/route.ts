import { connection } from "next/server";

export async function GET(): Promise<Response> {
  await connection();
  return Response.json({ live: Boolean(process.env.COMPOSIO_API_KEY) });
}
