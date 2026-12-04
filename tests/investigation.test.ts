import { describe, expect, test } from "vitest";
import { ToolkitCatalog } from "@/composio/catalog";
import { Library } from "@/domain/library";
import { guideRecordSchema } from "@/guides/schema";
import { InvestigationError, STAGES, type RunEvent } from "@/investigation/events";
import { Investigation } from "@/investigation/investigation";
import { identify } from "@/investigation/subject";
import { FakeGateway, MemoryGuideStore } from "./fixtures/fake-gateway";
import { dropboxRecord } from "./fixtures/guide";

const library = Library.fromContent();
const catalog = new ToolkitCatalog([
  { slug: "strava", name: "Strava", appUrl: "https://www.strava.com/", oauth: true, managed: true },
]);

function investigation(gateway = new FakeGateway(), store = new MemoryGuideStore()) {
  const events: RunEvent[] = [];
  const deps = { gateway, store, library, catalog, now: () => new Date("2026-12-04T10:00:00Z") };
  return { gateway, store, events, run: new Investigation(deps, (event) => events.push(event)) };
}

describe("identifying the app", () => {
  test.each([
    ["dropbox.com", "dropbox", "dropbox", true],
    ["Strava", "strava", "strava", false],
    ["https://www.strava.com/clubs", "strava", "strava", false],
    ["Fieldwire Plans", "fieldwire-plans", null, false],
    ["https://app.harvestapp.co.uk", "harvestapp", null, false],
  ])("reads %s", (query, slug, toolkit, inLibrary) => {
    expect(identify(query, library, catalog)).toMatchObject({ slug, composioToolkit: toolkit, inLibrary });
  });

  test("gives up on a name with nothing to go on", () => {
    expect(() => identify("&&&", library, catalog)).toThrow(InvestigationError);
  });
});

describe("investigation", () => {
  test("works through every stage, saves a valid guide and reports done", async () => {
    const { run, events, store } = investigation();

    const record = await run.run("dropbox", false);

    const stages = events.flatMap((event) => (event.type === "stage" ? [event.stage] : []));
    expect(stages).toEqual([...STAGES]);
    expect(events.at(-1)).toEqual({ type: "done", slug: "dropbox" });
    expect(guideRecordSchema.parse(store.saved.get("dropbox"))).toEqual(record);
    expect(record.composio?.managedOAuth).toBe(true);
    expect(JSON.stringify(record)).not.toContain("within one hour");
  });

  test("retries a blocked page with stricter cleaning, then goes on without it", async () => {
    const gateway = new FakeGateway();
    gateway.blockedPage = "S2";
    const { run, events } = investigation(gateway);

    await run.run("dropbox", false);

    expect(gateway.batches[1]?.map((request) => request.id)).toEqual(["S2"]);
    expect(gateway.batches[0]?.[1]?.prompt).toContain("$secret");
    expect(gateway.batches[1]?.[0]?.prompt).not.toContain("$secret");
    expect(events.some((event) => event.type === "progress" && event.message.startsWith("Skipped"))).toBe(true);
    expect(events.at(-1)?.type).toBe("done");
  });

  test("reuses a recent guide unless asked to check again", async () => {
    const store = new MemoryGuideStore();
    await investigation(new FakeGateway(), store).run.run("dropbox", false);
    const second = investigation(new FakeGateway(), store);

    await second.run.run("dropbox", false);

    expect(second.gateway.batches).toEqual([]);
    expect(second.events.at(-1)).toEqual({ type: "done", slug: "dropbox" });
  });

  test("repairs a draft once", async () => {
    const gateway = new FakeGateway();
    gateway.draftReplies = ["not json", ...gateway.draftReplies];
    const { run } = investigation(gateway);

    await expect(run.run("dropbox", false)).resolves.toMatchObject({ slug: "dropbox" });
    expect(gateway.batches.at(-1)?.[0]?.prompt).toContain("Your JSON failed these checks");
  });

  test("fails at the draft stage when the repair also fails", async () => {
    const gateway = new FakeGateway();
    gateway.draftReplies = ["not json", "still not json"];

    await expect(investigation(gateway).run.run("dropbox", false)).rejects.toMatchObject({
      stage: "draft",
      message: "The draft didn't hold together. Try again.",
    });
  });

  test("releases the sandbox, even when the draft fails", async () => {
    const gateway = new FakeGateway();
    gateway.draftReplies = ["no", "no"];

    await expect(investigation(gateway).run.run("dropbox", false)).rejects.toMatchObject({ stage: "draft" });

    expect(gateway.closed).toBe(1);
  });

  test("never replaces a guide I reviewed, even when asked to check again", async () => {
    const store = new MemoryGuideStore();
    await store.put(dropboxRecord());
    const second = investigation(new FakeGateway(), store);

    await second.run.run("dropbox", true);

    expect(second.gateway.batches).toEqual([]);
    expect(store.saved.get("dropbox")).toEqual(dropboxRecord());
  });

  test("gives later model calls only the time that is left", async () => {
    let seconds = 0;
    const gateway = new FakeGateway();
    const deps = {
      gateway,
      store: new MemoryGuideStore(),
      library,
      catalog,
      now: () => new Date(Date.parse("2026-12-04T10:00:00Z") + (seconds += 20) * 1000),
    };

    await new Investigation(deps, () => {}).run("dropbox", false);

    expect(gateway.budgets[1]).toBeLessThan(gateway.budgets[0]!);
    expect(gateway.budgets[0]).toBeLessThan(280_000);
  });

  test("keeps the finished guide when Composio's toolkit details can't be read", async () => {
    const gateway = new FakeGateway();
    gateway.toolkitFailure = new Error("unavailable");

    await expect(investigation(gateway).run.run("dropbox", false)).resolves.toMatchObject({ composio: null });
  });

  test("ignores search results with unreadable addresses", async () => {
    const gateway = new FakeGateway();
    gateway.hits = [...gateway.hits, { url: "not an address", title: "Dropbox", snippet: "" }];

    await expect(investigation(gateway).run.run("dropbox", false)).resolves.toMatchObject({ slug: "dropbox" });
  });

  test("reads pages directly and leaves the shared page reader alone", async () => {
    const { run, gateway } = investigation();

    await run.run("dropbox", false);

    expect(gateway.readerCalls).toBe(0);
  });

  test.each([
    ["the direct read fails", (gateway: FakeGateway) => (gateway.directFailure = new Error("sandbox down"))],
    ["pages come back empty", (gateway: FakeGateway) => (gateway.directPage = () => "")],
  ])("falls back to the page reader when %s", async (_case, breakDirect) => {
    const gateway = new FakeGateway();
    breakDirect(gateway);

    await expect(investigation(gateway).run.run("dropbox", false)).resolves.toMatchObject({ slug: "dropbox" });
    expect(gateway.readerCalls).toBeGreaterThan(0);
  });

  test("resends pages as plain text when the sandbox refuses them", async () => {
    const gateway = new FakeGateway();
    gateway.refuseCode = true;

    await expect(investigation(gateway).run.run("dropbox", false)).resolves.toMatchObject({ slug: "dropbox" });
    expect(gateway.batches[0]?.[0]?.prompt).not.toContain("$secret");
  });

  test("still writes a library guide from known pages when search is out", async () => {
    const gateway = new FakeGateway();
    gateway.searchFailure = new Error("shared public search quota was exceeded");
    const { run, events } = investigation(gateway);

    await expect(run.run("dropbox", false)).resolves.toMatchObject({ slug: "dropbox" });

    expect(events).toContainEqual({ type: "progress", stage: "search", message: "10 of 10 searches failed: the shared search limit" });
    expect(gateway.fetched).toContain("https://www.dropbox.com/developers/reference/developer-guide");
  });

  test("finds docs through the site's own index when search is out", async () => {
    const gateway = new FakeGateway();
    gateway.searchFailure = new Error("shared public search quota was exceeded");
    const listed = ["oauth", "app-review", "scopes", "rate-limits"].map((name) => `- [${name}](https://docs.fieldwire.com/${name})`);
    const readable = gateway.directPage;
    gateway.directPage = (url) => (url.endsWith("llms.txt") ? listed.join("\n") : readable(url));

    await expect(investigation(gateway).run.run("https://fieldwire.com", false)).resolves.toMatchObject({ slug: "fieldwire" });
    expect(gateway.fetched).toContain("https://docs.fieldwire.com/app-review");
  });

  test("asks for the website when search is out and only a name is known", async () => {
    const gateway = new FakeGateway();
    gateway.searchFailure = new Error("shared public search quota was exceeded");

    await expect(investigation(gateway).run.run("Fieldwire Plans", false)).rejects.toMatchObject({
      stage: "search",
      message:
        "Web search has hit its shared hourly limit. Paste the app's website address so I can read its docs directly, or try again later.",
    });
  });

  test("refuses to write a guide from only a handful of facts", async () => {
    const gateway = new FakeGateway();
    gateway.extraction = { ...gateway.extraction, facts: gateway.extraction.facts.slice(0, 2) };

    await expect(investigation(gateway).run.run("dropbox", false)).rejects.toMatchObject({ stage: "verify" });
  });

  test("says it can't find an app no result mentions", async () => {
    const gateway = new FakeGateway();
    gateway.hits = [];

    await expect(investigation(gateway).run.run("asdfgh", false)).rejects.toMatchObject({ stage: "identify" });
  });
});
