import { getJson, getText } from "../http.js";
import type { RawJob, Source } from "../types.js";

export const LIST_SOURCE_IDS = new Set(["simplify", "jobright"]);

/*
 * Community-maintained lists. These lag the ATS APIs by hours-to-days, so they only serve as a
 * safety net for companies we don't poll directly. Anything they surface still goes through the
 * same filters and dedupe as everything else.
 */

interface SimplifyListing {
  id: string;
  company_name: string;
  title: string;
  url: string;
  active: boolean;
  is_visible: boolean;
  terms?: string[];
  locations?: string[];
  date_posted?: number;
  category?: string;
}

export function simplify(repo = "SimplifyJobs/Summer2027-Internships"): Source {
  return {
    name: `simplify:${repo}`,
    async fetch(): Promise<RawJob[]> {
      const data = await getJson<SimplifyListing[]>(
        `https://raw.githubusercontent.com/${repo}/dev/.github/scripts/listings.json`,
      );
      return data
        .filter((l) => l.active && l.is_visible)
        .map((l) => ({
          id: l.id,
          source: "simplify",
          company: l.company_name,
          title: l.title,
          url: l.url,
          location: l.locations?.join(" | "),
          postedAt: l.date_posted ? new Date(l.date_posted * 1000).toISOString() : undefined,
          description: l.terms?.join(", "),
        }));
    },
  };
}

const ROW_RE =
  /^\|\s*\*\*\[([^\]]+)\]\([^)]*\)\*\*\s*\|\s*\*\*\[([^\]]+)\]\(([^)]+)\)\*\*\s*\|\s*([^|]*)\|/gm;

/** Jobright-style markdown tables: | **[Company](url)** | **[Title](url)** | Location | ... */
export function jobrightList(repo: string): Source {
  return {
    name: `jobright:${repo}`,
    async fetch(): Promise<RawJob[]> {
      const md = await getText(`https://raw.githubusercontent.com/${repo}/master/README.md`);
      const out: RawJob[] = [];
      for (const m of md.matchAll(ROW_RE)) {
        const [, company, title, url, location] = m;
        if (!company || !title || !url) continue;
        const id = /jobs\/info\/([a-f0-9]+)/.exec(url)?.[1] ?? url;
        out.push({
          id,
          source: "jobright",
          company: company.trim(),
          title: title.trim(),
          url: url.trim(),
          location: location?.trim(),
        });
      }
      return out;
    },
  };
}
