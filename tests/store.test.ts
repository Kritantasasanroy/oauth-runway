import { describe, expect, test } from "vitest";
import { LayeredGuideStore } from "@/guides/store";
import { dropboxRecord } from "./fixtures/guide";
import { emptyStore } from "./fixtures/directory-store";

describe("guide stores", () => {
  test("round-trips a guide through a directory", async () => {
    const store = await emptyStore();

    await store.put(dropboxRecord());

    expect(await store.get("dropbox")).toEqual(dropboxRecord());
    expect(await store.get("missing")).toBeNull();
    expect(await store.get("../etc/passwd")).toBeNull();
  });

  test.each([
    ["reviewed", "2026-12-01", "2026-12-04", "library"],
    ["generated", "2026-12-01", "2026-12-04", "fresh"],
    ["generated", "2026-12-04", "2026-12-01", "library"],
  ] as const)("for a %s library guide of %s and a run of %s shows the %s one", async (status, shipped, fresh, shown) => {
    const library = await emptyStore();
    const generated = await emptyStore();
    await library.put({ ...dropboxRecord(), status, checkedOn: shipped, summary: "library" });
    await generated.put({ ...dropboxRecord(), status: "generated", checkedOn: fresh, summary: "fresh" });

    const found = await new LayeredGuideStore(library, generated).get("dropbox");

    expect(found?.summary).toBe(shown);
  });
});
