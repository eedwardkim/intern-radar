import { getJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface GhJob {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  first_published?: string;
  location?: { name?: string };
}

export function greenhouse(company: string, board: string): Source {
  return {
    name: `greenhouse:${board}`,
    company,
    async fetch(): Promise<RawJob[]> {
      const data = await getJson<{ jobs: GhJob[] }>(
        `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=false`,
      );
      return data.jobs.map((j) => ({
        id: String(j.id),
        source: "greenhouse",
        company,
        title: j.title,
        url: j.absolute_url,
        location: j.location?.name,
        postedAt: j.first_published ?? j.updated_at,
        greenhouseBoard: board,
      }));
    },
  };
}
