import { describe, expect, test } from "vitest";
import { PublicFirst } from "@/composio/fallback";

const limited = async (): Promise<string> => {
  throw new Error("Keenable's shared public search quota was exceeded");
};

function counting(answer: string) {
  const calls = { count: 0 };
  return { calls, run: async () => ((calls.count += 1), answer) };
}

describe("search route", () => {
  test("uses the public route while it has room", async () => {
    const account = counting("account");

    expect(await new PublicFirst().run(async () => "public", account.run)).toBe("public");
    expect(account.calls.count).toBe(0);
  });

  test("switches to the account when the public limit is reached and stays there for a while", async () => {
    let time = 0;
    const route = new PublicFirst(() => time);
    const publicRoute = counting("public");

    expect(await route.run(limited, async () => "account")).toBe("account");
    expect(await route.run(publicRoute.run, async () => "account")).toBe("account");
    time = 16 * 60_000;
    expect(await route.run(publicRoute.run, async () => "account")).toBe("public");
    expect(publicRoute.calls.count).toBe(1);
  });

  test("keeps other failures on the public route", async () => {
    const account = counting("account");
    const broken = async (): Promise<string> => {
      throw new Error("page could not be extracted");
    };

    await expect(new PublicFirst().run(broken, account.run)).rejects.toThrow("page could not be extracted");
    expect(account.calls.count).toBe(0);
  });

  test("ignores a site's own rate limit relayed by the page reader", async () => {
    const account = counting("account");
    const relayed = async (): Promise<string> => {
      throw new Error("KEENABLE_FETCH_URL_PUBLIC failed: the page answered 429 Too Many Requests: rate limit exceeded");
    };

    await expect(new PublicFirst().run(relayed, account.run)).rejects.toThrow("429");
    expect(account.calls.count).toBe(0);
  });

  test("reports the limit when there is no account to switch to", async () => {
    const missing = async (): Promise<string> => {
      throw new Error("No connected account found");
    };

    await expect(new PublicFirst().run(limited, missing)).rejects.toThrow(/quota was exceeded/);
  });
});
