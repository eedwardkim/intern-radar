import type { RawJob, Source } from "../types.js";

interface MetaJob {
  id: string;
  title: string;
  locations?: string[];
  teams?: string[];
}

const DOC_ID = "9114524511922157"; // CareersJobSearchResultsQuery
const LSD = "AVqbxe3J_YA";

export function meta(searches = ["intern"]): Source {
  return {
    name: "meta",
    company: "Meta",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const q of searches) {
        const body = new URLSearchParams({
          lsd: LSD,
          fb_api_req_friendly_name: "CareersJobSearchResultsQuery",
          doc_id: DOC_ID,
          variables: JSON.stringify({
            search_input: {
              q,
              divisions: [],
              offices: [],
              roles: [],
              leadership_levels: [],
              saved_jobs: [],
              saved_searches: [],
              sub_teams: [],
              teams: [],
              is_leadership: false,
              is_remote_only: false,
              sort_by_new: true,
              page: 1,
              results_per_page: null,
            },
          }),
        });
        const res = await fetch("https://www.metacareers.com/graphql", {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            "x-fb-lsd": LSD,
            "user-agent": "Mozilla/5.0",
          },
          body,
          signal: AbortSignal.timeout(20_000),
        });
        if (!res.ok) throw new Error(`meta: ${res.status}`);
        const json = (await res.json()) as { data?: { job_search?: MetaJob[] }; errors?: unknown };
        if (!json.data?.job_search) throw new Error(`meta: unexpected response ${JSON.stringify(json).slice(0, 200)}`);
        for (const j of json.data.job_search) {
          out.set(j.id, {
            id: j.id,
            source: "meta",
            company: "Meta",
            title: j.title,
            url: `https://www.metacareers.com/jobs/${j.id}/`,
            location: j.locations?.slice(0, 3).join(" | "),
          });
        }
      }
      return [...out.values()];
    },
  };
}
