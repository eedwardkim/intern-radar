import { getText } from "../http.js";
import type { RawJob, Source } from "../types.js";

const BASE = "https://www.google.com/about/careers/applications/";
const LINK_RE =
  /href="jobs\/results\/(\d+)-([a-z0-9-]+)\?[^"]*"\s+aria-label="Learn more about ([^"]+)"/g;
const LOCATION_RE = /<span class="r0wTof[^"]*">([^<]+)<\/span>/g;

function decode(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function parseGoogleResults(html: string): RawJob[] {
  const jobs: RawJob[] = [];
  for (const m of html.matchAll(LINK_RE)) {
    const [, id, slug, label] = m;
    if (!id || !slug || !label || m.index === undefined) continue;
    const cardStart = html.lastIndexOf('<li class="lLd3Je"', m.index);
    const locationText = cardStart < 0 ? "" : html.slice(cardStart, m.index);
    const locations = [...new Set([...locationText.matchAll(LOCATION_RE)]
      .map((part) => decode(part[1]!.trim().replace(/^;\s*/, ""))))];
    jobs.push({
      id,
      source: "google",
      company: "Google",
      title: decode(label),
      url: `${BASE}jobs/results/${id}-${slug}`,
      ...(locations.length ? { location: locations.join(" | ") } : {}),
    });
  }
  return jobs;
}

/** Google Careers has no public JSON API; the results page embeds each job as a link with an aria-label title. */
export function google(searches = ["intern"]): Source {
  return {
    name: "google",
    company: "Google",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const q of searches) {
        for (let page = 1; page <= 5; page++) {
          const html = await getText(
            `${BASE}jobs/results/?q=${encodeURIComponent(q)}&employment_type=INTERN&sort_by=date&page=${page}`,
          );
          const jobs = parseGoogleResults(html);
          for (const job of jobs) out.set(job.id, job);
          if (jobs.length < 20) break;
        }
      }
      return [...out.values()];
    },
  };
}
