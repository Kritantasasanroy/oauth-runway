import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DirectoryGuideStore } from "@/guides/store";

export async function emptyStore(): Promise<DirectoryGuideStore> {
  return new DirectoryGuideStore(await mkdtemp(path.join(tmpdir(), "runway-")));
}
