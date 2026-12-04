import { describe, expect, test } from "vitest";
import { POST } from "@/app/api/generate/route";
import { refusalMessage, takeLines, type RunEvent } from "@/investigation/events";
import { runKey } from "@/investigation/live-run";
import { clientAddress, HourlyLimit } from "@/investigation/rate-limit";
import { SharedRuns } from "@/investigation/shared-runs";

function post(body: string) {
  return POST(new Request("http://runway.test/api/generate", { method: "POST", body }));
}

describe("generate route", () => {
  test.each([
    ["an empty query", JSON.stringify({ query: "" })],
    ["a query over 200 characters", JSON.stringify({ query: "a".repeat(201) })],
    ["markup", JSON.stringify({ query: "<script>" })],
    ["a body that is not JSON", "hubspot"],
  ])("refuses %s", async (_name, body) => {
    const response = await post(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toHaveProperty("error");
  });
});

describe("reading the stream", () => {
  test("keeps an unfinished line for the next chunk", () => {
    expect(takeLines('{"a":1}\n{"b":2}\n{"c"')).toEqual({ lines: ['{"a":1}', '{"b":2}'], rest: '{"c"' });
    expect(takeLines("partial")).toEqual({ lines: [], rest: "partial" });
  });

  test.each([
    ['{"error":"Slow down."}', "Slow down."],
    ["<html>gateway timeout</html>", "The request failed with status 504."],
  ])("explains the refusal %s", (body, message) => {
    expect(refusalMessage(body, 504)).toBe(message);
  });
});

describe("run limits", () => {
  test("allows a fixed number of runs per hour for each visitor", () => {
    const limit = new HourlyLimit(2);

    expect([1, 2, 3].map((minute) => limit.allow("a", minute * 60_000))).toEqual([true, true, false]);
    expect(limit.allow("b", 180_000)).toBe(true);
    expect(limit.allow("a", 3_700_000)).toBe(true);
  });

  test("identifies a visitor by the first forwarded address", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": "1.1.1.1, 10.0.0.1" }))).toBe("1.1.1.1");
    expect(clientAddress(new Headers())).toBe("local");
  });

  test("shares one run between two ways of naming an app", () => {
    expect(runKey("HubSpot")).toBe(runKey("https://www.hubspot.com/"));
  });

  test("lets a second click follow the run already going", async () => {
    const runs = new SharedRuns();
    let starts = 0;
    const done: RunEvent = { type: "done", slug: "dropbox" };
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const start = async (emit: (event: RunEvent) => void) => {
      starts += 1;
      await gate;
      emit(done);
    };

    const first = runs.join("dropbox", start);
    const second = runs.join("dropbox", start);
    release();

    const texts = await Promise.all([first, second].map((stream) => new Response(stream).text()));
    expect(texts).toEqual([`${JSON.stringify(done)}\n`, `${JSON.stringify(done)}\n`]);
    expect(starts).toBe(1);
  });
});
