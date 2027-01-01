import type { MatchedJob, RawJob, Tier } from "./types.js";
import { LIST_SOURCE_IDS } from "./sources/lists.js";
import { isBlockedEmployer, isPriority, isVettedEmployer } from "./priority.js";

/*
 * Title-first filtering. Descriptions are inconsistent across ATSs, so every rule that decides
 * whether to alert reads the title; the description is only used as a season/year signal.
 */

const INTERN_RE = /\b(intern|interns|internship|internships|co-?op|summer analyst)\b/i;

const CORE_RE: [RegExp, string][] = [
  [/\bproduct marketing\b|\bpmm\b|\bapmm\b/i, "product marketing"],
  [/\bbusiness (?:undergrad(?:uate)?|student) intern(?:ship)?\b|\bbusiness intern(?:ship)? program\b|\bmarketing (?:rotation|leadership|aspire)\b|\bbrand management intern/i, "marketing program"],
  [/\bbusiness\b.*\bundergrad(?:uate)?\s+internships?\b/i, "marketing program"],
  [/\bgo[- ]to[- ]market\b|\bgtm\b/i, "go-to-market"],
  [/^(?!.*\b(?:product manag|apm\b)).*(?:\bmarketing\b|\bcampaign\b|\bdemand gen)/i, "marketing"],
  [/\bsocial media\b|\bcontent (?:creator|creation|marketing|strategy|production)\b|\binfluencer\b|\blifecycle marketing\b/i, "marketing"],
  [/^(?!.*\b(?:product manag|apm\b)).*\bbrand\b/i, "brand"],
  [/^(?!.*\b(?:product manag|apm\b)).*\bgrowth\b/i, "growth"],
];

const ADJACENT_RE: [RegExp, string][] = [
  [/\b(associate )?product manag(er|ement)\b|\bapm\b|\bproduct intern\b/i, "product management"],
  [/\bcommunications?\b|\bcomms\b|\bpublic relations\b|\bpr\b/i, "communications"],
  [/\bbusiness development\b|\bbizdev\b|\bpartnerships?\b/i, "business development"],
  [/\bstrategy( & | and )operations\b|\bbizops\b|\bbusiness operations\b|\bstrategy\b/i, "strategy & ops"],
  [/\brevenue\b|\bsales (strategy|operations|ops|enablement)\b|\bsales (& |and )marketing\b/i, "revenue"],
  [/\bcommunity\b|\bdeveloper relations\b|\bdevrel\b|\bdeveloper advocate\b/i, "community"],
  [/\bproduct (ops|operations|strategy|solutions)\b/i, "product-adjacent"],
  [/\bcustomer success\b|\bcustomer experience\b/i, "customer"],
  [/\bfounder'?s? (associate|office)\b|\bchief of staff\b/i, "founder's office"],
];

const SENIOR_ASSOCIATE_RE = /\bsenior associate\b|\bsr\.?\s+associate\b/i;
const GRADUATE_DEGREE_RE =
  /\bmba\b|\bms\b|\bphd\b|\bph\.?\s*d\b|\bmaster'?s?\b|\bgraduate (student|intern)\b|\bdoctoral\b/i;
const UNDERGRAD_INDICATOR_RE =
  /\b(?:bs|ba|b\.s\.?|b\.a\.?|bachelor'?s?|undergrad(?:uate)?)\b/i;

/** Roles that are "internships" in name only. */
const REJECT_RE: [RegExp, string][] = [
  [/\bnew[- ]grad(uate)?s?\b|\brecent grad(uate)?s?\b|\bearly career\b|\bentry[- ]level\b/i, "new grad"],
  [SENIOR_ASSOCIATE_RE, "graduate-degree only"],
  [GRADUATE_DEGREE_RE, "graduate-degree only"],
  [/\byear[- ]round\b/i, "year-round"],
  [/\bugc\b|user[- ]generated/i, "UGC"],
  [/^(?!.*\bcontent creator\b).*\bcreator\b/i, "creator"],
  [/\bambassador\b|\bcampus rep\b|\bstudent rep\b/i, "ambassador"],
  [/\bvideo (editor|editing)\b|\bvideographer\b|\bphotograph/i, "video/photo"],
  [/\bunpaid\b|\bvolunteer\b|\bcommission[- ]only\b|\bequity[- ]only\b/i, "unpaid"],
  [/\btiktok (creator|talent)\b|\bon[- ]camera\b|\btalent\b/i, "on-camera talent"],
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
  /\b(india|bangalore|bengaluru|hyderabad|mumbai|pune|chennai|gurgaon|noida|china|shanghai|beijing|shenzhen|hong kong|taiwan|taipei|singapore|japan|tokyo|korea|seoul|australia|sydney|melbourne|uk|united kingdom|london|ireland|dublin|cork|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|serbia|belgrade|israel|tel aviv|brazil|sao paulo|são paulo|mexico|mexico city|canada|toronto|vancouver|montreal|switzerland|zurich|sweden|stockholm|denmark|copenhagen|italy|milan|milano|luxembourg|portugal|lisbon|uae|dubai|philippines|manila|indonesia|jakarta|vietnam|ho chi minh|hanoi|thailand|bangkok|malaysia|kuala lumpur|egypt|nigeria|kenya|south africa|argentina|colombia|chile|czech|prague|romania|hungary|budapest|austria|vienna|belgium|brussels|finland|helsinki|norway|oslo|new zealand|turkey|istanbul|saudi|riyadh|pakistan|bangladesh|sri lanka|prc)\b/i;

const ADDITIONAL_NON_US_RE = /\b(?:guatemala|costa rica|peru|panama|dominican republic|ecuador|uruguay|hk)\b/i;
const NON_US_LOCATION_PREFIX_RE = /^(?!US\b)[A-Z]{2}\s+-\s+/i;

const US_HINT_RE =
  /\b(?:us|usa|united states)\b|\bu\.s\.(?=\W|$)|\bremote\s+us\b|\b(?:seattle|san francisco|bay area|los angeles|austin|chicago|boston|denver|atlanta|miami|menlo park|mountain view|sunnyvale|cupertino|santa clara|palo alto|redmond|bellevue|nyc|new york)\b/i;

const US_STATE_RE =
  /,\s*(?:alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|district of columbia|AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/i;

function urlLocation(url: string): string {
  try {
    const pathname = decodeURIComponent(new URL(url).pathname);
    const location = /\/job\/([^/]+)/i.exec(pathname)?.[1];
    return location?.replace(/[-_/]+/g, " ") ?? "";
  } catch {
    return "";
  }
}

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

export type RoleMatch = { tier: Tier; reason: string } | { reject: string } | undefined;

/** Profile-specific title matching and season exceptions. */
export interface ProfileRules {
  includeFall2027?: boolean;
  isBlockedEmployer(company: string): boolean;
  isVettedEmployer(company: string): boolean;
  isPriority(company: string, reason: string): boolean;
  matchRole(title: string): RoleMatch;
  noMatch: string;
}

const MARKETING_RULES: ProfileRules = {
  includeFall2027: true,
  isBlockedEmployer,
  isVettedEmployer,
  isPriority,
  matchRole,
  noMatch: "not a marketing/product/GTM role",
};

export function classify(job: RawJob, opts: FilterOptions = {}): Verdict {
  return classifyWith(MARKETING_RULES, job, opts);
}

export function classifyWith(rules: ProfileRules, job: RawJob, opts: FilterOptions = {}): Verdict {
  if (rules.isBlockedEmployer(job.company)) return { ok: false, why: "blocked employer" };

  const title = job.title.trim();

  if (!INTERN_RE.test(title)) return { ok: false, why: "not an internship" };

  const hasUndergradIndicator = UNDERGRAD_INDICATOR_RE.test(title);
  for (const [re, why] of REJECT_RE) {
    if (re === GRADUATE_DEGREE_RE && hasUndergradIndicator) continue;
    if (re.test(title)) return { ok: false, why };
  }

  if (LIST_SOURCE_IDS.has(job.source) && !rules.isVettedEmployer(job.company))
    return { ok: false, why: "unvetted employer (list source)" };

  const seasonVerdict = checkSeason(title, job.description, rules.includeFall2027, opts.now);
  if (seasonVerdict) return { ok: false, why: seasonVerdict };

  if (!opts.allowNonUS) {
    const collapsedLocations = job.location && /^\d+ locations$/i.test(job.location.trim());
    const placeText = [job.location, title, !job.location || collapsedLocations ? urlLocation(job.url) : ""]
      .filter(Boolean)
      .join(" ");
    if (job.location && NON_US_LOCATION_PREFIX_RE.test(job.location.trim()))
      return { ok: false, why: "non-US" };
    if (
      (NON_US_RE.test(placeText) || ADDITIONAL_NON_US_RE.test(placeText)) &&
      !US_HINT_RE.test(placeText) &&
      !US_STATE_RE.test(placeText)
    )
      return { ok: false, why: "non-US" };
  }

  const match = rules.matchRole(title);
  if (!match) return { ok: false, why: rules.noMatch };
  if ("reject" in match) return { ok: false, why: match.reject };

  return {
    ok: true,
    job: { ...job, tier: match.tier, reason: match.reason, priority: rules.isPriority(job.company, match.reason) },
  };
}

function matchRole(title: string): RoleMatch {
  if (/\bdata scientist\b/i.test(title) && !/\bproduct manag(er|ement)\b/i.test(title))
    return { reject: "data science" };
  const roleException =
    /\bproduct manag(er|ement)\b|\bproduct marketing\b|\bpmm\b|\bapmm\b|\bapm\b|\btechnical marketing\b/i.test(title);
  if (!roleException) {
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
function checkSeason(title: string, description: string | undefined, includeFall2027 = false, now = new Date()): string | undefined {
  const year = targetYear(now);
  const isAllowedFall = (term: Term) =>
    includeFall2027 && now.getUTCFullYear() <= 2027 && term.year === 2027 && /^(fall|autumn)$/.test(term.season);
  const isOffSeason = (term: Term) => OFF_SEASON.has(term.season) && !isAllowedFall(term);

  const titleTerms = terms(title);
  const titleYears = [...title.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  if (titleTerms.length > 0 && titleTerms.every(isOffSeason)) return "fall/winter term";
  if (titleYears.length > 0 && titleYears.every((y) => y < year) && !titleTerms.some(isAllowedFall))
    return `stale cycle (${titleYears.join("/")})`;
  if (titleTerms.length > 0 || titleYears.length > 0) return undefined;

  const descTerms = terms(description ?? "").filter((t) => t.year !== undefined);
  if (descTerms.length === 0) return undefined;
  if (descTerms.every(isOffSeason)) return "fall/winter term (description)";
  if (descTerms.every((t) => (t.year ?? year) < year && !isAllowedFall(t)))
    return `stale cycle (${descTerms.map((t) => t.year).join("/")})`;
  return undefined;
}
