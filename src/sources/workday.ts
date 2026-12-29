import { postJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface WdPosting {
  title: string;
  externalPath?: string;
  locationsText?: string;
  postedOn?: string;
  bulletFields?: string[];
}

interface WdResponse {
  total: number;
  jobPostings: WdPosting[];
}

const PAGE = 20;

/** "Posted Today" / "Posted Yesterday" / "Posted 3 Days Ago" -> ISO date (day precision). */
function parsePostedOn(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const t = text.toLowerCase();
  const d = new Date();
  if (t.includes("today")) return d.toISOString();
  if (t.includes("yesterday")) {
    d.setDate(d.getDate() - 1);
    return d.toISOString();
  }
  const m = /(\d+)\+?\s+days?/.exec(t);
  if (m) {
    d.setDate(d.getDate() - Number(m[1]));
    return d.toISOString();
  }
  return undefined;
}

/**
 * Workday CXS job search. `host` like "nvidia.wd5.myworkdayjobs.com", `tenant` like "nvidia",
 * `site` like "NVIDIAExternalCareerSite". Workday sorts by relevance, so we run a couple of
 * targeted searches and page a bit into each rather than pulling the whole board.
 */
export function workday(
  company: string,
  host: string,
  tenant: string,
  site: string,
  searches = ["intern"],
  maxResults = 200,
): Source {
  const base = `https://${host}/wday/cxs/${tenant}/${site}/jobs`;
  return {
    name: `workday:${tenant}`,
    company,
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const searchText of searches) {
        for (let offset = 0; offset < maxResults; offset += PAGE) {
          const res = await postJson<WdResponse>(base, { appliedFacets: {}, limit: PAGE, offset, searchText });
          for (const p of res.jobPostings ?? []) {
            if (!p.externalPath || !p.title) continue;
            const id = p.externalPath.split("_").pop() ?? p.externalPath;
            out.set(id, {
              id,
              source: "workday",
              company,
              title: p.title,
              url: `https://${host}/en-US/${site}${p.externalPath}`,
              location: p.locationsText,
              postedAt: parsePostedOn(p.postedOn),
            });
          }
          if (offset + PAGE >= (res.total ?? 0) || (res.jobPostings ?? []).length < PAGE) break;
        }
      }
      return [...out.values()];
    },
  };
}
