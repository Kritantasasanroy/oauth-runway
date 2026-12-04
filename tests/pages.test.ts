import { describe, expect, test } from "vitest";
import { canonicalUrl, cleanText, inferOfficialDomains, PageSet, rankCandidates } from "@/investigation/pages";
import { searchQueries } from "@/investigation/queries";
import results from "./fixtures/dropbox-search.json";

describe("search queries", () => {
  test("asks eight questions about an app with unknown docs", () => {
    expect(searchQueries("Calendly", "Calendly", null)).toHaveLength(8);
  });

  test("also asks the provider's verification rules when the app belongs to another company", () => {
    const queries = searchQueries("Gmail", "Google", "google.com");

    expect(queries).toHaveLength(10);
    expect(queries.some((query) => query.query.startsWith("Google OAuth app verification"))).toBe(true);
  });

  test("adds two questions limited to the known documentation site", () => {
    const queries = searchQueries("HubSpot", "HubSpot", "developers.hubspot.com");

    expect(queries).toHaveLength(10);
    expect(queries.filter((query) => query.site === "developers.hubspot.com")).toHaveLength(2);
  });
});

describe("search ranking", () => {
  const candidates = rankCandidates(results, ["dropbox.com"]);

  test("merges tracking variants of one page", () => {
    const guides = candidates.filter((candidate) => candidate.url === "https://dropbox.com/developers/reference/developer-guide");

    expect(guides).toHaveLength(1);
  });

  test("treats a Markdown copy of a page as the same page", () => {
    const hit = { url: "https://developer.dropbox.com/oauth-guide", title: "OAuth", snippet: "" };

    expect(rankCandidates([[hit, { ...hit, url: `${hit.url}.md` }]], ["dropbox.com"])).toHaveLength(1);
  });

  test("keeps each question's best page, even one only that question found", () => {
    const hit = (path: string) => ({ url: `https://dropbox.com/${path}`, title: path, snippet: "" });
    const popular = Array.from({ length: 12 }, (_, index) => hit(`docs/${index}`));

    const picked = rankCandidates([popular, popular, [hit("limits")]], ["dropbox.com"]);

    expect(picked.map((candidate) => candidate.title)).toContain("limits");
    expect(picked).toHaveLength(10);
  });

  test("keeps ten official pages and no third parties when there are enough", () => {
    expect(candidates).toHaveLength(10);
    expect(candidates.every((candidate) => candidate.official)).toBe(true);
  });

  test("fills in with third parties when official pages are scarce", () => {
    const sparse = rankCandidates(results, ["dropbox.tech"]);

    expect(sparse.filter((candidate) => candidate.official).length).toBeLessThan(6);
    expect(sparse.filter((candidate) => !candidate.official)).toHaveLength(2);
  });

  test("asks for every page over https, as saved guides require", () => {
    expect(canonicalUrl("http://developer.xero.com/pricing")).toBe("https://developer.xero.com/pricing");
  });

  test("works out the official site from the results", () => {
    expect(inferOfficialDomains(results.flat(), "Dropbox")).toEqual(["dropbox.com"]);
  });

  test("drops fragments and tracking parameters from addresses", () => {
    expect(canonicalUrl("https://Docs.Example.org/a/?utm_source=x&id=2&hl=en#top")).toBe("https://docs.example.org/a?id=2");
  });
});

describe("page text", () => {
  const raw = "Intro ![logo](https://x.test/a.png)\n```\nrm -rf /\n```\n<div>Click</div> `client_id` at https://x.test/docs {now}";

  test("removes code blocks, images and tags", () => {
    expect(cleanText(raw, "normal")).toBe("Intro \n \n Click `client_id` at https://x.test/docs {now}");
  });

  test("also removes inline code, addresses and symbols on a strict pass", () => {
    expect(cleanText(raw, "strict")).toBe("Intro \n \n Click at now ");
  });

  test("numbers readable pages in rank order and drops short ones", () => {
    const candidate = { url: "https://dropbox.com/a", title: "A", official: true };
    const pages = PageSet.of([
      { candidate, content: "too short" },
      { candidate, content: "x".repeat(500) },
      { candidate, content: "y".repeat(50_000) },
    ]);

    expect(pages.size).toBe(2);
    expect(pages.bySourceId("S2")?.raw).toHaveLength(40_000);
  });
});
