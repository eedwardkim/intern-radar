import { getJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface MicrosoftPosition {
  id: string | number;
  name: string;
  standardizedLocations?: string[];
  positionUrl: string;
}

interface MicrosoftSearchResponse {
  data?: {
    positions?: MicrosoftPosition[];
  };
}

const BASE = "https://apply.careers.microsoft.com";
const PAGE_SIZE = 10;
const MAX_PAGES = 30;

export function parseMicrosoftResults(response: MicrosoftSearchResponse): RawJob[] {
  return (response.data?.positions ?? []).map((position) => ({
    id: String(position.id),
    source: "microsoft",
    company: "Microsoft",
    title: position.name,
    url: `${BASE}${position.positionUrl}`,
    ...(position.standardizedLocations?.length
      ? { location: position.standardizedLocations.join(" | ") }
      : {}),
  }));
}

export function microsoft(searches = ["intern", "intern marketing", "intern product"]): Source {
  return {
    name: "microsoft",
    company: "Microsoft",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const query of searches) {
        for (let page = 0; page < MAX_PAGES; page++) {
          const start = page * PAGE_SIZE;
          const response = await getJson<MicrosoftSearchResponse>(
            `${BASE}/api/pcsx/search?domain=microsoft.com&query=${encodeURIComponent(query)}&location=United%20States&start=${start}&num=${PAGE_SIZE}`,
          );
          const jobs = parseMicrosoftResults(response);
          for (const job of jobs) out.set(job.id, job);
          if ((response.data?.positions?.length ?? 0) < PAGE_SIZE) break;
        }
      }
      return [...out.values()];
    },
  };
}
