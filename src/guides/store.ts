import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { BlobNotFoundError, head, put } from "@vercel/blob";
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/domain/app";
import { guideRecordSchema, type GuideRecord } from "./schema";

export interface GuideStore {
  get(slug: string): Promise<GuideRecord | null>;
  put(record: GuideRecord): Promise<void>;
}

function isSlug(slug: string): boolean {
  return slug.length <= SLUG_MAX_LENGTH && SLUG_PATTERN.test(slug);
}

function serialize(record: GuideRecord): string {
  return `${JSON.stringify(record, null, 2)}\n`;
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export class DirectoryGuideStore implements GuideStore {
  constructor(private readonly directory: string) {}

  async get(slug: string): Promise<GuideRecord | null> {
    if (!isSlug(slug)) {
      return null;
    }
    let text: string;
    try {
      text = await readFile(this.file(slug), "utf8");
    } catch (error) {
      if (isMissingFile(error)) {
        return null;
      }
      throw error;
    }
    return guideRecordSchema.parse(JSON.parse(text));
  }

  async put(record: GuideRecord): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.file(record.slug), serialize(record));
  }

  private file(slug: string): string {
    return path.join(this.directory, `${slug}.json`);
  }
}

export class BlobGuideStore implements GuideStore {
  async get(slug: string): Promise<GuideRecord | null> {
    if (!isSlug(slug)) {
      return null;
    }
    let url: string;
    try {
      ({ url } = await head(this.pathname(slug)));
    } catch (error) {
      if (error instanceof BlobNotFoundError) {
        return null;
      }
      throw error;
    }
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Reading the saved guide "${slug}" failed with status ${response.status}`);
    }
    return guideRecordSchema.parse(await response.json());
  }

  async put(record: GuideRecord): Promise<void> {
    await put(this.pathname(record.slug), serialize(record), {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
  }

  private pathname(slug: string): string {
    return `guides/${slug}.json`;
  }
}

export class LayeredGuideStore implements GuideStore {
  constructor(
    private readonly library: GuideStore,
    private readonly generated: GuideStore,
  ) {}

  async get(slug: string): Promise<GuideRecord | null> {
    const shipped = await this.library.get(slug);
    if (shipped?.status === "reviewed") {
      return shipped;
    }
    const fresh = await this.generated.get(slug);
    if (shipped === null || (fresh !== null && fresh.checkedOn >= shipped.checkedOn)) {
      return fresh;
    }
    return shipped;
  }

  put(record: GuideRecord): Promise<void> {
    return this.generated.put(record);
  }
}

export function libraryGuides(): DirectoryGuideStore {
  return new DirectoryGuideStore(path.join(process.cwd(), "content", "guides"));
}

export function guideStoreFromEnvironment(): LayeredGuideStore {
  const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
  const generated = hasBlob ? new BlobGuideStore() : new DirectoryGuideStore(path.join(process.cwd(), ".data", "guides"));
  return new LayeredGuideStore(libraryGuides(), generated);
}
