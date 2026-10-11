import { getJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface AshbyJob {
  id: string;
  title: string;
  jobUrl: string;
  location?: string;
  publishedAt?: string;
  isListed?: boolean;
  employmentType?: string;
  descriptionPlain?: string;
}

export function ashby(company: string, board: string): Source {
  return {
    name: `ashby:${board}`,
    company,
    async fetch(): Promise<RawJob[]> {
      const data = await getJson<{ jobs: AshbyJob[] }>(`https://api.ashbyhq.com/posting-api/job-board/${board}`);
      return data.jobs
        .filter((j) => j.isListed !== false)
        .map((j) => ({
          id: j.id,
          source: "ashby",
          company,
          title: j.title,
          url: j.jobUrl,
          location: j.location,
          postedAt: j.publishedAt,
          description: j.descriptionPlain?.slice(0, 2000),
        }));
    },
  };
}
