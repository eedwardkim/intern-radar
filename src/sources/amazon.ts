import { getJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface AmazonJob {
  id_icims: string;
  title: string;
  job_path: string;
  normalized_location?: string;
  posted_date?: string;
  description_short?: string;
}

export function amazon(searches = ["marketing intern", "product manager intern"]): Source {
  return {
    name: "amazon",
    company: "Amazon",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const q of searches) {
        const data = await getJson<{ jobs: AmazonJob[] }>(
          `https://www.amazon.jobs/en/search.json?base_query=${encodeURIComponent(q)}&sort=recent&result_limit=100&offset=0&country=USA`,
        );
        for (const j of data.jobs ?? []) {
          const posted = j.posted_date ? new Date(j.posted_date) : undefined;
          out.set(j.id_icims, {
            id: j.id_icims,
            source: "amazon",
            company: "Amazon",
            title: j.title,
            url: `https://www.amazon.jobs${j.job_path}`,
            location: j.normalized_location,
            postedAt: posted && !Number.isNaN(posted.getTime()) ? posted.toISOString() : undefined,
            description: j.description_short?.trim().slice(0, 2000),
          });
        }
      }
      return [...out.values()];
    },
  };
}
