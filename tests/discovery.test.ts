import { describe, expect, test } from "vitest";
import { fetchCell, readFetchOutput } from "@/composio/python";
import { indexAddresses, relevantLinks } from "@/investigation/discovery";

describe("finding documentation without search", () => {
  test("looks for an index on the usual documentation hosts", () => {
    const addresses = indexAddresses({ docDomains: ["slack.com"] });

    expect(addresses).toContain("https://docs.slack.com/llms.txt");
    expect(addresses).toContain("https://developers.slack.com/docs/llms.txt");
    expect(addresses).toContain("https://developers.slack.com/sitemap.xml");
    expect(addresses).toHaveLength(24);
  });

  test("keeps the links about approval and puts the closest first", () => {
    const index = [
      "- [Brand guide](https://x.test/brand)",
      "- [Scopes](https://x.test/auth/scopes)",
      "- [OAuth app review and marketplace listing](https://x.test/review)",
    ].join("\n");

    expect(relevantLinks([index], ["x.test"]).map((hit) => hit.url)).toEqual(["https://x.test/review", "https://x.test/auth/scopes"]);
  });
});

describe("sitemaps and other sites", () => {
  test("reads sitemap entries and ignores other sites and assets", () => {
    const sitemap = "<url><loc>https://developers.x.com/docs/oauth</loc></url><url><loc>https://x.com/oauth.png</loc></url>";
    const page = "[OAuth guide](https://ads.example.org/oauth)";

    expect(relevantLinks([sitemap, page], ["x.com"]).map((hit) => hit.url)).toEqual(["https://developers.x.com/docs/oauth"]);
  });
});

describe("ranking discovered links", () => {
  test("prefers developer pages over sign-up links", () => {
    const home = "[Register free](https://www.x.com/register/free) [Authentication](https://developers.x.com/docs/authentication)";

    expect(relevantLinks([home], ["x.com"]).map((hit) => hit.url)).toEqual(["https://developers.x.com/docs/authentication"]);
  });
});

describe("page fetching cell", () => {
  test("passes addresses to Python and reads back the file address", () => {
    const cell = fetchCell(["https://x.test/a"]);

    expect(cell).toContain('URLS = json.loads("[\\"https://x.test/a\\"]")');
    expect(readFetchOutput('noise\nRUNWAY_RESULT {"url":"https://files.test/p.json"}')).toBe("https://files.test/p.json");
    expect(readFetchOutput("Traceback")).toBeNull();
  });
});
