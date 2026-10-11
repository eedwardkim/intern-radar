import { getJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface EfPosition {
  id: number;
  name: string;
  location?: string;
  t_create?: number;
  canonicalPositionUrl?: string;
}

/** Eightfold-hosted career sites (Netflix, etc.): `https://{host}/api/apply/v2/jobs`. */
export function eightfold(company: string, host: string, domain: string, searches = ["intern"]): Source {
  return {
    name: `eightfold:${domain}`,
    company,
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const q of searches) {
        for (let start = 0; start < 200; start += 50) {
          const data = await getJson<{ count: number; positions: EfPosition[] }>(
            `https://${host}/api/apply/v2/jobs?domain=${domain}&query=${encodeURIComponent(q)}&start=${start}&num=50`,
          );
          for (const p of data.positions) {
            out.set(String(p.id), {
              id: String(p.id),
              source: "eightfold",
              company,
              title: p.name,
              url: p.canonicalPositionUrl ?? `https://${host}/careers/job/${p.id}`,
              location: p.location,
              postedAt: p.t_create ? new Date(p.t_create * 1000).toISOString() : undefined,
            });
          }
          if (start + 50 >= data.count) break;
        }
      }
      return [...out.values()];
    },
  };
}
