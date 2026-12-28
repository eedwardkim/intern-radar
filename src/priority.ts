import { DIRECT_COMPANIES } from "./companies.js";

const COMPANY_SUFFIXES = new Set(["inc", "llc", "corp", "corporation", "company", "the", "co"]);

const PRIORITY_COMPANIES = new Set(
  [
    "Google",
    "YouTube",
    "Alphabet",
    "Meta",
    "Facebook",
    "Instagram",
    "Apple",
    "Amazon",
    "AWS",
    "Netflix",
    "Microsoft",
    "NVIDIA",
    "TikTok",
    "ByteDance",
    "OpenAI",
    "Anthropic",
    "xAI",
    "Stripe",
    "Airbnb",
    "Uber",
    "Lyft",
    "DoorDash",
    "Instacart",
    "Databricks",
    "Snowflake",
    "Figma",
    "Notion",
    "Ramp",
    "Plaid",
    "Coinbase",
    "Robinhood",
    "Roblox",
    "Discord",
    "Pinterest",
    "Snap",
    "Reddit",
    "LinkedIn",
    "Salesforce",
    "Adobe",
    "Spotify",
    "Duolingo",
    "Atlassian",
    "Palantir",
    "Anduril",
    "Scale AI",
    "Rippling",
    "Brex",
    "Shopify",
    "HubSpot",
    "Canva",
    "Datadog",
    "Perplexity",
    "Cursor",
    "Anysphere",
    "Vercel",
    "Linear",
    "Waymo",
    "Tesla",
    "SpaceX",
    "Epic Games",
    "Riot Games",
    "Kalshi",
    "Polymarket",
    "Mercury",
    "Chime",
    "Cloudflare",
    "Airtable",
    "Glean",
    "Harvey",
    "ElevenLabs",
    "Replit",
    "Lovable",
    "Supabase",
    "Block",
    "Square",
    "Cash App",
    "Affirm",
    "Twitch",
    "Netflix",
  ].map(normalizeCompany),
);

const BLOCKED_EMPLOYERS = new Set(
  [
    "Gilead",
    "HPE",
    "Philips",
    "Caterpillar",
    "3M",
    "Boeing",
    "Medtronic",
    "Home Depot",
    "CVS Health",
    "Constellation Brands",
    "Travelers",
    "USAA",
    "Applied Materials",
    "AspenTech",
    "FIS",
    "Micron",
    "Abbott",
    "Amgen",
    "Roche",
    "Bristol Myers Squibb",
    "HP",
    "GM",
    "Intel",
  ].map(normalizeCompany),
);

const EXTRA_VETTED_COMPANIES = [
  "Abnormal Security",
  "Latch",
  "Levels",
  "Udemy",
  "Microsoft",
  "Uber",
  "Rippling",
  "Canva",
  "HubSpot",
  "Shopify",
  "Intuit",
  "Nike",
  "Lululemon",
  "Procter & Gamble",
  "P&G",
  "PepsiCo",
  "L'Oréal",
  "Estée Lauder",
  "Unilever",
  "Mars",
  "Red Bull",
  "Spotify",
  "Warner Music Group",
  "Universal Music Group",
  "NBCUniversal",
  "Paramount",
  "Peloton",
  "Goldman Sachs",
  "Morgan Stanley",
  "JPMorgan Chase",
  "American Express",
  "Bain",
  "McKinsey",
  "BCG",
].map(normalizeCompany);

const VETTED_COMPANIES = new Set([
  ...PRIORITY_COMPANIES,
  ...DIRECT_COMPANIES.map(normalizeCompany),
  ...EXTRA_VETTED_COMPANIES,
]);

const PRIORITY_REASONS = new Set([
  "product marketing",
  "marketing program",
  "go-to-market",
  "marketing",
  "brand",
  "growth",
]);

export function normalizeCompany(company: string): string {
  return company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((word) => word && !COMPANY_SUFFIXES.has(word))
    .join("");
}

export function isPriority(company: string, reason: string): boolean {
  return PRIORITY_COMPANIES.has(normalizeCompany(company)) && PRIORITY_REASONS.has(reason);
}

export function isBlockedEmployer(company: string): boolean {
  return BLOCKED_EMPLOYERS.has(normalizeCompany(company));
}

export function isVettedEmployer(company: string): boolean {
  const normalized = normalizeCompany(company);
  return !BLOCKED_EMPLOYERS.has(normalized) && VETTED_COMPANIES.has(normalized);
}
