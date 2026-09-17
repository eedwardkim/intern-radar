import { getText } from "../http.js";
import type { RawJob, Source } from "../types.js";

const BASE = "https://www.google.com/about/careers/applications/";
const LINK_RE =
  /href="jobs\/results\/(\d+)-([a-z0-9-]+)\?[^"]*"\s+aria-label="Learn more about ([^"]+)"/g;

function decode(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

/** Google Careers has no public JSON API; the results page embeds each job as a link with an aria-label title. */
export function google(searches = ["intern"]): Source {
  return {
    name: "google",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const q of searches) {
        for (let page = 1; page <= 5; page++) {
          const html = await getText(
            `${BASE}jobs/results/?q=${encodeURIComponent(q)}&employment_type=INTERN&sort_by=date&page=${page}`,
          );
          let n = 0;
          for (const m of html.matchAll(LINK_RE)) {
            const [, id, slug, label] = m;
            if (!id || !slug || !label) continue;
            n++;
            out.set(id, {
              id,
              source: "google",
              company: "Google",
              title: decode(label),
              url: `${BASE}jobs/results/${id}-${slug}`,
            });
          }
          if (n < 20) break;
        }
      }
      return [...out.values()];
    },
  };
}
