import type { MatchedJob, RawJob, Tier } from "./types.js";
import { LIST_SOURCE_IDS } from "./sources/lists.js";
import { isPriority, isVettedEmployer } from "./priority.js";

/*
 * Title-first filtering. Descriptions are inconsistent across ATSs, so every rule that decides
 * whether to alert reads the title; the description is only used as a season/year signal.
 */

const INTERN_RE = /\b(intern|interns|internship|internships|co-?op|summer analyst)\b/i;

const CORE_RE: [RegExp, string][] = [
  [/\bproduct marketing\b|\bpmm\b|\bapmm\b/i, "product marketing"],
  [/\b(associate )?product manag(er|ement)\b|\bapm\b|\bproduct intern\b/i, "product management"],
  [/\bgo[- ]to[- ]market\b|\bgtm\b/i, "go-to-market"],
  [/\bgrowth\b/i, "growth"],
];

const ADJACENT_RE: [RegExp, string][] = [
  [/\bmarketing\b|\bcampaign\b|\bdemand gen/i, "marketing"],
  [/\bbrand\b/i, "brand"],
  [/\bcommunications?\b|\bcomms\b|\bpublic relations\b|\bpr\b/i, "communications"],
  [/\bbusiness development\b|\bbizdev\b|\bpartnerships?\b/i, "business development"],
  [/\bstrategy( & | and )operations\b|\bbizops\b|\bbusiness operations\b|\bstrategy\b/i, "strategy & ops"],
  [/\brevenue\b|\bsales (strategy|operations|ops|enablement)\b|\bsales (& |and )marketing\b/i, "revenue"],
  [/\bcommunity\b|\bdeveloper relations\b|\bdevrel\b|\bdeveloper advocate\b/i, "community"],
  [/\bproduct (ops|operations|strategy|solutions)\b/i, "product-adjacent"],
  [/\bcustomer success\b|\bcustomer experience\b/i, "customer"],
  [/\bfounder'?s? (associate|office)\b|\bchief of staff\b/i, "founder's office"],
];

/** Roles that are "internships" in name only. */
const REJECT_RE: [RegExp, string][] = [
  [/\bnew[- ]grad(uate)?s?\b|\brecent grad(uate)?s?\b|\bearly career\b|\bentry[- ]level\b/i, "new grad"],
  [/\bmba\b|\bms\b|\bphd\b|\bph\.?\s*d\b|\bmaster'?s?\b|\bgraduate (student|intern)\b|\bdoctoral\b/i, "graduate-degree only"],
  [/\byear[- ]round\b/i, "year-round"],
  [/\bugc\b|user[- ]generated/i, "UGC"],
  [/\bcontent creator\b|\bcreator\b|\binfluencer\b/i, "creator/influencer"],
  [/\bambassador\b|\bcampus rep\b|\bstudent rep\b/i, "ambassador"],
  [/\bvideo (editor|editing)\b|\bvideographer\b|\bphotograph/i, "video/photo"],
  [/\bunpaid\b|\bvolunteer\b|\bcommission[- ]only\b|\bequity[- ]only\b/i, "unpaid"],
  [/\btiktok (creator|talent)\b|\bon[- ]camera\b|\btalent\b/i, "on-camera talent"],
  [/\bsocial media (intern|assistant|coordinator)\b/i, "social media grunt work"],
  [/\bcopywrit/i, "copywriting"],
  [/\bgraphic design/i, "graphic design"],
  [/\bsdr\b|\bsales development\b|\baccount development\b/i, "SDR"],
];

/** Technical roles that only slip through via an adjacent keyword ("Quantitative Strategy Developer"). */
const TECHNICAL_RE: [RegExp, string][] = [
  [/\b(ux|user) research/i, "research"],
  [/\bengineer(ing)?\b|\bdeveloper\b|\bdevelopment engineer/i, "engineering"],
  [/\bquant(itative)?\b|\btrad(er|ing)\b/i, "quant"],
  [/\bdata scien|\banalytics engineer|\bmachine learning\b|\b(ml|ai) research/i, "data science"],
  [/\b(sde|swe|phd|ph\.d\.)\b/i, "engineering/PhD"],
  [/\b(ux|ui|visual|graphic|product) design/i, "design"],
];

const NON_US_RE =
  /\b(india|bangalore|bengaluru|hyderabad|mumbai|pune|chennai|gurgaon|noida|china|shanghai|beijing|shenzhen|hong kong|taiwan|taipei|singapore|japan|tokyo|korea|seoul|australia|sydney|melbourne|uk|united kingdom|london|ireland|dublin|cork|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|israel|tel aviv|brazil|sao paulo|são paulo|mexico|mexico city|canada|toronto|vancouver|montreal|switzerland|zurich|sweden|stockholm|denmark|copenhagen|italy|milan|portugal|lisbon|uae|dubai|philippines|manila|indonesia|jakarta|vietnam|ho chi minh|hanoi|thailand|bangkok|malaysia|kuala lumpur|egypt|nigeria|kenya|south africa|argentina|colombia|chile|czech|prague|romania|hungary|budapest|austria|vienna|belgium|brussels|finland|helsinki|norway|oslo|new zealand|turkey|istanbul|saudi|riyadh|pakistan|bangladesh|sri lanka|prc)\b/i;

const US_HINT_RE =
  /\b(us|u\.s\.|usa|united states|remote|ca|ny|tx|wa|ma|il|ga|fl|az|nc|va|pa|dc|ut|mn|oh|mi|nj|md|tn|wi|mo|ct|nv|sc|ky|al|ia|ks|ar|ne|id|nm|nh|ri|mt|sd|nd|ak|vt|wv|wy|ms|california|new york|texas|washington|seattle|san francisco|bay area|los angeles|austin|chicago|boston|denver|atlanta|miami|menlo park|mountain view|sunnyvale|cupertino|santa clara|palo alto|redmond|bellevue|nyc)\b/i;

const CYCLE_MONTH = 6;

/** The hiring cycle we care about: after June we're recruiting for next year's spring/summer. */
export function targetYear(now = new Date()): number {
  return now.getUTCMonth() + 1 >= CYCLE_MONTH ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
}

export interface FilterOptions {
  now?: Date;
  allowNonUS?: boolean;
}

export type Verdict = { ok: true; job: MatchedJob } | { ok: false; why: string };

export function classify(job: RawJob, opts: FilterOptions = {}): Verdict {
  const title = job.title.trim();

  if (!INTERN_RE.test(title)) return { ok: false, why: "not an internship" };

  for (const [re, why] of REJECT_RE) if (re.test(title)) return { ok: false, why };

  if (LIST_SOURCE_IDS.has(job.source) && !isVettedEmployer(job.company))
    return { ok: false, why: "unvetted employer (list source)" };

  const seasonVerdict = checkSeason(title, job.description, opts.now);
  if (seasonVerdict) return { ok: false, why: seasonVerdict };

  if (!opts.allowNonUS && job.location) {
    const loc = job.location;
    if (NON_US_RE.test(loc) && !US_HINT_RE.test(loc) && !/,\s*IN(?:,|$)/.test(loc))
      return { ok: false, why: `non-US (${loc})` };
    // Workday collapses multi-site postings to "N Locations"; the primary site is still in the URL slug.
    if (/^\d+ locations$/i.test(loc.trim())) {
      const slug = decodeURIComponent(new URL(job.url).pathname).replace(/[-_/]+/g, " ");
      if (NON_US_RE.test(slug)) return { ok: false, why: `non-US (${slug.trim()})` };
    }
  }

  const match = matchRole(title);
  if (!match) return { ok: false, why: "not a marketing/product/GTM role" };
  if ("reject" in match) return { ok: false, why: match.reject };

  return {
    ok: true,
    job: { ...job, tier: match.tier, reason: match.reason, priority: isPriority(job.company, match.reason) },
  };
}

function matchRole(title: string): { tier: Tier; reason: string } | { reject: string } | undefined {
  if (/\bdata scientist\b/i.test(title) && !/\bproduct manag(er|ement)\b/i.test(title))
    return { reject: "data science" };
  const productRoleException = /\bproduct manag(er|ement)\b|\bproduct marketing\b|\bpmm\b|\bapmm\b|\bapm\b/i.test(title);
  if (!productRoleException) {
    for (const [re, reject] of TECHNICAL_RE) if (re.test(title)) return { reject };
  }
  for (const [re, reason] of CORE_RE) if (re.test(title)) return { tier: "core", reason };
  for (const [re, reason] of ADJACENT_RE) if (re.test(title)) return { tier: "adjacent", reason };
  return undefined;
}

const TERM_RE = /\b(spring|summer|fall|autumn|winter)\b(?:\s+(?:of\s+)?(20\d{2}))?|\b(20\d{2})\s+(spring|summer|fall|autumn|winter)\b/gi;

interface Term {
  season: string;
  year?: number;
}

function terms(text: string): Term[] {
  return [...text.matchAll(TERM_RE)].map((m) => {
    const season = (m[1] ?? m[4] ?? "").toLowerCase();
    const y = m[2] ?? m[3];
    return { season, year: y ? Number(y) : undefined };
  });
}

const OFF_SEASON = new Set(["fall", "autumn", "winter"]);

/**
 * Titles are trusted verbatim. Descriptions only count when they name an explicit term
 * ("Fall 2026", "summer of 2027"), since "fall" and bare years show up in prose constantly.
 */
function checkSeason(title: string, description: string | undefined, now?: Date): string | undefined {
  const year = targetYear(now);

  const titleTerms = terms(title);
  const titleYears = [...title.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  if (titleTerms.length > 0 && titleTerms.every((t) => OFF_SEASON.has(t.season))) return "fall/winter term";
  if (titleYears.length > 0 && titleYears.every((y) => y < year)) return `stale cycle (${titleYears.join("/")})`;
  if (titleTerms.length > 0 || titleYears.length > 0) return undefined;

  const descTerms = terms(description ?? "").filter((t) => t.year !== undefined);
  if (descTerms.length === 0) return undefined;
  if (descTerms.every((t) => OFF_SEASON.has(t.season))) return "fall/winter term (description)";
  if (descTerms.every((t) => (t.year ?? year) < year)) return `stale cycle (${descTerms.map((t) => t.year).join("/")})`;
  return undefined;
}
