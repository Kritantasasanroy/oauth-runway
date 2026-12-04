import { describe, expect, test } from "vitest";
import { POST } from "@/app/api/generate/route";
import type { RunEvent } from "@/investigation/events";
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

describe("run limits", () => {
  test("allows a fixed number of runs per hour for each visitor", () => {
    const limit = new HourlyLimit(2);

    expect([1, 2, 3].map((minute) => limit.allow("a", minute * 60_000))).toEqual([true, true, false]);
    expect(limit.allow("b", 180_000)).toBe(true);
    expect(limit.allow("a", 3_700_000)).toBe(true);
  });

  test("forgets visitors once their hour has passed", () => {
    const limit = new HourlyLimit(1);
    limit.allow("a", 0);

    limit.allow("b", 3_700_000);

    expect(limit.tracked).toBe(1);
  });

  test("identifies a visitor by the address the host sets, not one they send", () => {
    const first = new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "9.9.9.9" });
    const second = new Headers({ "x-real-ip": "1.1.1.1", "x-forwarded-for": "8.8.8.8" });

    expect(clientAddress(first)).toBe(clientAddress(second));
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
