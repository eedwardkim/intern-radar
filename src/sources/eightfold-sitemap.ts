import { getText, HttpResponseError } from "../http.js";
import type { RawJob, Source } from "../types.js";

const countryNames = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });

export class IncompleteSitemapScanError extends Error {
  constructor(cause: HttpResponseError, readonly jobs: RawJob[]) {
    super(cause.message, { cause });
  }
}

interface PostalAddress {
  addressLocality?: string;
  addressRegion?: string;
  addressCountry?: string | { name?: string };
}

interface JobPosting {
  "@type"?: string;
  title?: string;
  jobLocation?: { address?: PostalAddress } | { address?: PostalAddress }[];
  datePosted?: string;
}

export function parseJobPosting(html: string, url: string, company: string): RawJob | undefined {
  const [, id] = /\/careers\/job\/(\d+)/.exec(new URL(url).pathname) ?? [];
  if (!id) return undefined;
  for (const [, script] of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    if (!script) continue;
    let posting: JobPosting | null;
    try {
      posting = JSON.parse(script) as JobPosting | null;
    } catch {
      continue;
    }
    if (posting?.["@type"] !== "JobPosting" || typeof posting.title !== "string") continue;
    const locations = [posting.jobLocation].flat().flatMap((place) => {
      const address = place?.address;
      if (!address) return [];
      const countryCode = typeof address.addressCountry === "string" ? address.addressCountry : address.addressCountry?.name;
      const country = countryCode && /^[A-Z]{2}$/.test(countryCode) ? countryNames.of(countryCode) ?? countryCode : countryCode;
      const region = countryCode && address.addressRegion?.endsWith(`,${countryCode}`)
        ? address.addressRegion.slice(0, -countryCode.length - 1)
        : address.addressRegion;
      const location = [address.addressLocality, country === "United States" ? region : undefined, country].filter(Boolean).join(", ");
      return location ? [location] : [];
    });
    const datePosted = posting.datePosted ?? "";
    const posted = Date.parse(/^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(datePosted) ? `${datePosted}Z` : datePosted);
    return {
      id,
      source: "eightfold",
      company,
      title: posting.title,
      url,
      ...(locations.length ? { location: locations.join(" | ") } : {}),
      ...(Number.isFinite(posted) ? { postedAt: new Date(posted).toISOString() } : {}),
    };
  }
  return undefined;
}

export function eightfoldSitemap(company: string, host: string, domain: string): Source {
  const origin = `https://${host}`;
  return {
    name: `eightfold:${domain}`,
    company,
    async fetch(): Promise<RawJob[]> {
      const xml = await getText(`${origin}/careers/sitemap.xml?domain=${encodeURIComponent(domain)}`);
      if (!/<urlset\b/i.test(xml)) throw new Error("Expected an Eightfold jobs sitemap");
      const urls = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].flatMap(([, loc]) => {
        if (!loc) return [];
        const url = new URL(loc.trim().replace(/&amp;/g, "&"));
        return url.origin === origin && /^\/careers\/job\/\d+-.*\b(?:interns?|internships?|co-op|summer-analyst)\b/i.test(url.pathname)
          ? [url.href]
          : [];
      }))];
      const jobs: RawJob[] = [];
      let next = 0;
      let throttleError: HttpResponseError | undefined;
      await Promise.all(Array.from({ length: 4 }, async () => {
        while (!throttleError && next < urls.length) {
          const url = urls[next++]!;
          try {
            const job = parseJobPosting(await getText(url), url, company);
            if (job) jobs.push(job);
          } catch (error) {
            if (error instanceof HttpResponseError && (error.status === 429 || error.challenge)) {
              throttleError ??= error;
            }
          }
        }
      }));
      jobs.sort((a, b) => a.id.localeCompare(b.id));
      if (throttleError) throw new IncompleteSitemapScanError(throttleError, jobs);
      return jobs;
    },
  };
}
