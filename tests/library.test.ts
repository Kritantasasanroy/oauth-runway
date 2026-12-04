import { describe, expect, test } from "vitest";
import { hostFromQuery, registrableDomain } from "@/domain/app";
import { Library } from "@/domain/library";

const library = Library.fromContent();

describe("app library", () => {
  test("lists one hundred apps with unique slugs", () => {
    expect(new Set(library.apps.map((app) => app.entry.slug)).size).toBe(100);
    expect(library.apps).toHaveLength(100);
  });

  test.each([
    ["hubspot", "hubspot"],
    ["HubSpot", "hubspot"],
    ["hubspot.com", "hubspot"],
    ["https://www.hubspot.com/pricing", "hubspot"],
    ["developers.hubspot.com", "hubspot"],
    ["  Twitter ", "x"],
    ["monday.com", "monday"],
    ["https://mail.google.com/", "gmail"],
  ])("finds %s", (query, slug) => {
    expect(library.find(query)?.entry.slug).toBe(slug);
  });

  test.each(["google.com", "developers.google.com", "asdfgh", "etsy shop", "hubspot.com:99999", "a.com:abc"])("finds nothing for %s", (query) => {
    expect(library.find(query)).toBeNull();
  });
});

describe("web addresses", () => {
  test.each([
    ["Calendly", null],
    ["https://www.calendly.com/pricing?x=1", "calendly.com"],
    ["developer.xero.com", "developer.xero.com"],
  ])("reads the host in %s", (query, host) => {
    expect(hostFromQuery(query)).toBe(host);
  });

  test.each([
    ["developers.hubspot.com", "hubspot.com"],
    ["www.shop.example.co.uk", "example.co.uk"],
    ["shop.example.com.sg", "example.com.sg"],
    ["mercadolibre.com.mx", "mercadolibre.com.mx"],
    ["foo.co.nz", "foo.co.nz"],
    ["docs.foo.github.io", "foo.github.io"],
  ])("reduces %s to its registrable domain", (host, domain) => {
    expect(registrableDomain(host)).toBe(domain);
  });
});
