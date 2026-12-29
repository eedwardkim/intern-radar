import { DIRECT_COMPANIES } from "./companies.js";
import { ORIE_DIRECT_COMPANIES } from "./companies-orie.js";
import { classifyWith, type FilterOptions, type ProfileRules, type RoleMatch, type Verdict } from "./filter.js";
import { normalizeCompany } from "./priority.js";
import type { RawJob } from "./types.js";

/*
 * Kaitlyn's lane: Cornell ORIE (operations research, supply chain, industrial & systems
 * engineering) at tech, transportation/logistics, and pharma/biotech/medtech. No finance.
 */

const FINANCE_RE =
  /\bfinanc(?:e|es|ial)\b|\bfp&a\b|\bfpa\b|\btreasury\b|\bcontroller(?:ship)?\b|\baccounting\b|\baccountant\b|\baccounts (?:payable|receivable)\b|\baudit\b|\btax\b|\bpayroll\b|\bbank(?:ing|er)?\b|\bib\b|\binvestments?\b|\binvestor\b|\bquant(?:itative)?\b|\btrad(?:er|ers|ing)\b|\bwealth\b|\basset management\b|\bprivate (?:equity|credit)\b|\bventure capital\b|\bhedge fund\b|\bequit(?:y research|ies)\b|\bcapital markets\b|\bsecurities\b|\bfixed income\b|\bcredit\b|\bmortgage\b|\bloans?\b|\bunderwrit|\bactuar/i;

const OFF_FUNCTION_RE =
  /\bmarketing\b|\bsales\b|\brecruit|\bhuman resources\b|\bhr\b|\blegal\b|\bcounsel\b|\bcommunications?\b|\bpharm\.?d\b/i;
const SALES_AND_OPERATIONS_PLANNING_RE = /\bsales (?:&|and) operations planning\b/gi;

const SOFTWARE_RE =
  /\bsoftware\b|\bswe\b|\bsde\b|\bdeveloper\b|\bfirmware\b|\bfull[- ]?stack\b|\bfront[- ]?end\b|\bback[- ]?end\b|\bdevops\b|\bmachine learning\b|\bml\b|\bdeep learning\b|\bllm\b|\bembodied (?:ai|intelligence)\b|\b(?:ai|artificial intelligence)(?:[ \/&-]+\w+){0,2}[ \/&-]+engineer(?:ing)?\b/i;

const CORE_RE: [RegExp, string][] = [
  [
    /\boperations research\b|\borie\b|\b(?:network|supply chain|route|routing|logistics|operations|inventory|mathematical) (?:optimi[sz]ation|modell?ing)\b|\boptimi[sz]ation (?:analyst|scientist|research)/i,
    "operations research",
  ],
  [
    /\bsupply[- ]chain\b|\bsupply (?:planning|planner|operations|management|manager|network)\b|\bsupply (?:&|and) demand\b|\bs&op\b|\bsiop\b|\bsales (?:&|and) operations planning\b/i,
    "supply chain",
  ],
  [/\bindustrial(?: (?:&|and) | ?\/ ?| )(?:systems )?engineer(?:ing)?\b|\bindustrial (?:&|and) systems\b/i, "industrial & systems engineering"],
  [
    /\blogistics\b|\btransportation (?:planning|analy\w+|operations|engineer\w*|management)\b|\bfreight\b|\bfulfil?lment\b|\bfleet (?:planning|operations)\b|\bdistribution (?:center|centre|operations|planning)\b|(?<!\bdata )\bwarehous(?:e|ing)\b|\bnetwork planning\b/i,
    "logistics",
  ],
  [
    /\bprocurement\b|\bpurchasing\b|\b(?:strategic|global|commodity|supplier) sourcing\b|\bsourcing (?:intern|analyst|specialist|co-?op)|\bsupplier (?:quality|development|management)\b|\bcommodity manag/i,
    "procurement",
  ],
  [/\binventory\b|\bdemand (?:planning|planner|forecast\w*)|\b(?:production|materials?|capacity) (?:planning|planner)\b/i, "inventory & demand planning"],
];

/** "Operations" that belongs to some other function ("IT Operations", "Product Operations"). */
const OTHER_OPERATIONS_RE =
  /\b(?:it|information technology|security|people|clinical|medical|revenue|product|creative|content|studio|events?|lab|laboratory|data cent(?:er|re)|data|network|cloud|developer|support|customer|community|store|restaurant|game|gaming|flight|safety|systems|ads?|advertising|search|user|institutional|government|space|spacecraft|mission|drone|solutions and)\s+operations\b/i;

/** Parentheticals usually name the hiring team ("(TikTok Shop - Operations)"), not the job. */
const PARENTHETICAL_RE = /[(（][^()（）]*[)）]/g;

/** Disciplines that only count when the title also names a core ORIE area. */
const OTHER_DISCIPLINE_RE = /\belectrical\b|\bmechanical\b|\bhardware\b|\bcivil\b|\bchemical engineer|\bdesign(?:er)?\b/i;

const ADJACENT_RE: [RegExp, string][] = [
  [
    /\boperations (?:analytics?|analyst|analysis|strategy|excellence|planning)\b|\boperational excellence\b|\bcontinuous improvement\b|\blean (?:manufacturing|six sigma)\b|\bsix sigma\b|\bdecision scien|\bbusiness analytics\b|\brevenue management\b|\banalytics\b.*\boperations\b|\boperations\b.*\banalytics\b/i,
    "operations analytics",
  ],
  [/\bmanufacturing\b|\bprocess (?:engineer(?:ing)?|improvement|excellence)\b|\bproduction (?:operations|control|supervisor)\b/i, "manufacturing & process engineering"],
  [/\boperations\b|\bbizops\b|\barea manager\b/i, "operations"],
];

export function matchOrieRole(title: string): RoleMatch {
  if (FINANCE_RE.test(title)) return { reject: "finance" };
  if (OFF_FUNCTION_RE.test(title.replace(SALES_AND_OPERATIONS_PLANNING_RE, " "))) return { reject: "other function" };
  if (SOFTWARE_RE.test(title) && !/\boperations research\b/i.test(title)) return { reject: "software/ML" };
  for (const [re, reason] of CORE_RE) if (re.test(title)) return { tier: "core", reason };
  if (OTHER_DISCIPLINE_RE.test(title)) return { reject: "other engineering/design" };
  if (OTHER_OPERATIONS_RE.test(title)) return undefined;
  const role = title.replace(PARENTHETICAL_RE, " ");
  for (const [re, reason] of ADJACENT_RE) if (re.test(role)) return { tier: "adjacent", reason };
  return undefined;
}

const names = (list: string[]) => new Set(list.map(normalizeCompany));

const PRIORITY_COMPANIES = names([
  // Tech
  "Google", "Alphabet", "Apple", "Amazon", "AWS", "Meta", "Microsoft", "NVIDIA", "Tesla", "SpaceX", "TikTok",
  "ByteDance", "Netflix", "OpenAI", "Anthropic", "Databricks", "Palantir", "Anduril", "Intel", "AMD", "Micron",
  "Micron Technology", "Qualcomm", "Dell", "HP", "HPE", "Hewlett Packard Enterprise", "Cisco",
  // Transportation and logistics
  "Uber", "Lyft", "DoorDash", "Instacart", "Waymo", "Zoox", "FedEx", "UPS", "DHL", "XPO", "GXO", "J.B. Hunt",
  "C.H. Robinson", "Ryder", "Maersk", "Flexport", "Delta", "Delta Air Lines", "United Airlines", "American Airlines",
  "Southwest Airlines", "Alaska Airlines", "Union Pacific", "CSX", "Norfolk Southern", "Amtrak", "Ford",
  "Ford Motor Company", "GM", "General Motors", "Toyota", "Rivian", "Boeing",
  // Pharma, biotech, medtech
  "Pfizer", "Merck", "Johnson & Johnson", "Eli Lilly", "Eli Lilly and Company", "Lilly", "Lilly USA", "Bristol Myers Squibb",
  "Gilead", "Gilead Sciences", "Amgen", "Regeneron", "Regeneron Pharmaceuticals", "AbbVie", "Abbott", "Moderna", "Novartis", "AstraZeneca", "GSK",
  "Sanofi", "Takeda", "Biogen", "Vertex", "Vertex Pharmaceuticals", "Genentech", "Roche", "Novo Nordisk",
  "Thermo Fisher", "Thermo Fisher Scientific", "Danaher", "Medtronic", "Boston Scientific", "Stryker", "BD",
  "Becton Dickinson", "Baxter", "Edwards Lifesciences", "Intuitive", "Intuitive Surgical", "Zimmer Biomet",
  "GE HealthCare", "Illumina",
]);

const BLOCKED_EMPLOYERS = names([
  "Goldman Sachs", "Morgan Stanley", "JPMorgan", "JPMorgan Chase", "Bank of America", "Citi", "Citigroup",
  "Wells Fargo", "Capital One", "BlackRock", "Blackstone", "Vanguard", "Fidelity Investments", "State Street",
  "Nasdaq", "S&P Global", "Jane Street", "Citadel", "Citadel Securities", "Two Sigma", "Jump Trading", "Point72",
  "DRW", "Hudson River Trading", "Optiver", "IMC", "IMC Trading", "Susquehanna", "SIG", "Five Rings",
  "Five Rings Capital",
]);

/** Employers trusted from community lists in addition to every directly polled company. */
const VETTED_COMPANIES = new Set([
  ...PRIORITY_COMPANIES,
  ...names([...DIRECT_COMPANIES, ...ORIE_DIRECT_COMPANIES]),
  ...names([
    "Walmart", "Target", "Wayfair", "Chewy", "Costco", "The Home Depot", "Home Depot", "Lowe's", "Nike",
    "Procter & Gamble", "P&G", "PepsiCo", "Unilever", "Honeywell", "Caterpillar", "Cummins", "John Deere",
    "Deere & Company", "3M", "Corning", "Applied Materials", "Lockheed Martin", "RTX", "Northrop Grumman",
    "GE Aerospace", "Siemens", "Philips", "McKesson", "Cardinal Health", "CVS Health", "Schneider", "Penske",
    "Werner", "Old Dominion", "Accenture", "Deloitte", "McKinsey", "Bain", "BCG", "ASML", "BAE Systems",
    "Bombardier", "Burlington Stores", "C&S Wholesale Grocers", "Canadian National Railway", "Cintas",
    "Emerson Electric", "EssilorLuxottica", "GlobalFoundries", "Haleon", "Hitachi", "Hubbell",
    "Hubbell Incorporated", "IBM", "Keurig Dr Pepper", "Kontoor Brands", "L3Harris Technologies", "Novonesis",
    "onsemi", "Oshkosh", "Samsung", "Seagate Technology", "Solar Turbines", "Staples", "Symbotic", "Tapestry",
    "Texas Instruments", "The Toro Company", "Uline", "Vertiv", "W.W. Grainger",
  ]),
]);

const ORIE_RULES: ProfileRules = {
  isBlockedEmployer: (company) => BLOCKED_EMPLOYERS.has(normalizeCompany(company)),
  isVettedEmployer: (company) => VETTED_COMPANIES.has(normalizeCompany(company)),
  isPriority: (company, reason) =>
    PRIORITY_COMPANIES.has(normalizeCompany(company)) && CORE_RE.some(([, core]) => core === reason),
  matchRole: matchOrieRole,
  noMatch: "not an ORIE/supply chain role",
};

export function classifyOrie(job: RawJob, opts: FilterOptions = {}): Verdict {
  return classifyWith(ORIE_RULES, job, opts);
}
