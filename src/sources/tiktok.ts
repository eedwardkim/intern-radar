import { postJson } from "../http.js";
import type { RawJob, Source } from "../types.js";

interface TtJob {
  id: string;
  title: string;
  description?: string;
  city_info?: { en_name?: string };
  recruit_type?: { en_name?: string };
}

const INTERN_RECRUIT_TYPE = "202";

export function tiktok(searches = ["marketing", "product"]): Source {
  return {
    name: "tiktok",
    company: "TikTok",
    async fetch(): Promise<RawJob[]> {
      const out = new Map<string, RawJob>();
      for (const keyword of searches) {
        const res = await postJson<{ code: number; data?: { job_post_list?: TtJob[] } }>(
          "https://api.lifeattiktok.com/api/v1/public/supplier/search/job/posts",
          {
            keyword,
            limit: 100,
            offset: 0,
            job_category_id_list: [],
            tag_id_list: [],
            location_code_list: [],
            subject_id_list: [],
            recruitment_id_list: [INTERN_RECRUIT_TYPE],
            portal_type: 2,
            job_function_id_list: [],
            storefront_id_list: [],
            portal_entrance: 1,
          },
          { "website-path": "tiktok" },
        );
        for (const j of res.data?.job_post_list ?? []) {
          out.set(j.id, {
            id: j.id,
            source: "tiktok",
            company: "TikTok",
            title: j.title,
            url: `https://lifeattiktok.com/search/${j.id}`,
            location: j.city_info?.en_name,
            description: j.description?.slice(0, 2000),
          });
        }
      }
      return [...out.values()];
    },
  };
}
