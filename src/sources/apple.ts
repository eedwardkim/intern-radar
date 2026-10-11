import { getText } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface AppleResult {
  id: string;
  positionId: string;
  postingTitle: string;
  transformedPostingTitle: string;
  postDateInGMT?: string;
  jobSummary?: string;
  locations?: { city?: string; stateProvince?: string; countryName?: string }[];
}

const MARKER = '__staticRouterHydrationData = JSON.parse("';

function extractResults(html: string): AppleResult[] {
  const s = html.indexOf(MARKER);
  if (s < 0) throw new Error("apple: hydration data not found");
  const start = s + MARKER.length;
  const end = html.indexOf('");', start);
  const inner = JSON.parse(`"${html.slice(start, end)}"`) as string;
  const data = JSON.parse(inner) as { loaderData?: { search?: { searchResults?: AppleResult[] } } };
  return data.loaderData?.search?.searchResults ?? [];
}

export function apple(searches = ["intern"]): Source {
  return {
    name: "apple",
    company: "Apple",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const q of searches) {
        for (let page = 1; page <= 5; page++) {
          const html = await getText(
            `https://jobs.apple.com/en-us/search?search=${encodeURIComponent(q)}&sort=newest&page=${page}`,
          );
          const results = extractResults(html);
          for (const r of results) {
            const loc = r.locations
              ?.map((l) => [l.city, l.stateProvince, l.countryName].filter(Boolean).join(", "))
              .join(" | ");
            out.set(r.positionId, {
              id: r.positionId,
              source: "apple",
              company: "Apple",
              title: r.postingTitle,
              url: `https://jobs.apple.com/en-us/details/${r.positionId}/${r.transformedPostingTitle}`,
              location: loc,
              postedAt: r.postDateInGMT,
              description: r.jobSummary?.slice(0, 2000),
            });
          }
          if (results.length < 20) break;
        }
      }
      return [...out.values()];
    },
  };
}
