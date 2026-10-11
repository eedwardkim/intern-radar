import { getJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  createdAt?: number;
  categories?: { location?: string; commitment?: string; team?: string };
  descriptionPlain?: string;
}

export function lever(company: string, site: string): Source {
  return {
    name: `lever:${site}`,
    company,
    async fetch(): Promise<RawJob[]> {
      const data = await getJson<LeverPosting[]>(`https://api.lever.co/v0/postings/${site}?mode=json`);
      return data.map((p) => ({
        id: p.id,
        source: "lever",
        company,
        title: p.text,
        url: p.hostedUrl,
        location: p.categories?.location,
        postedAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
        description: p.descriptionPlain?.slice(0, 2000),
      }));
    },
  };
}
