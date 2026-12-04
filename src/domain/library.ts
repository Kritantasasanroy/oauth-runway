import { z } from "zod";
import apps from "../../content/apps.json";
import { App, appEntrySchema, hostFromQuery, registrableDomain } from "./app";

export class Library {
  constructor(readonly apps: readonly App[]) {}

  static fromContent(): Library {
    return new Library(z.array(appEntrySchema).parse(apps).map((entry) => new App(entry)));
  }

  bySlug(slug: string): App | null {
    return this.apps.find((app) => app.entry.slug === slug) ?? null;
  }

  find(query: string): App | null {
    const host = hostFromQuery(query);
    return host === null ? (this.apps.find((app) => app.isCalled(query)) ?? null) : this.byHost(host);
  }

  private byHost(host: string): App | null {
    const exact = this.apps.find((app) => app.host() === host || app.isCalled(host));
    if (exact !== undefined) {
      return exact;
    }
    const domain = registrableDomain(host);
    const sharing = this.apps.filter((app) => registrableDomain(app.host()) === domain);
    const [first, ...others] = sharing;
    return others.length === 0 ? (first ?? null) : null;
  }
}
