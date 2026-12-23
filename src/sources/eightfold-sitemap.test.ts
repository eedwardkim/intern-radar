import { afterEach, expect, it, vi } from "vitest";
import { classify } from "../filter.js";
import { eightfoldSitemap, parseJobPosting } from "./eightfold-sitemap.js";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("reads internship job data from the official sitemap and skips non-internship URLs", async () => {
  const origin = "https://careers.qualcomm.com";
  const url = `${origin}/careers/job/123-product-management-internship?domain=qualcomm.com&src=sitemap`;
  const sitemap = `<urlset>
    <url><loc>${url.replace("&", "&amp;")}</loc></url>
    <url><loc>${origin}/careers/job/456-full-time-product-manager</loc></url>
    <url><loc>https://other.example/careers/job/789-marketing-internship</loc></url>
  </urlset>`;
  const job = {
    "@type": "JobPosting",
    title: "Product Management Internship - Summer 2027",
    datePosted: "2026-09-18T00:00:00",
    jobLocation: [{
      address: { addressLocality: "San Diego", addressRegion: "CA,US", addressCountry: { name: "US" } },
    }],
  };
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(sitemap))
    .mockResolvedValueOnce(new Response(`<script type="application/ld+json">${JSON.stringify(job)}</script>`));
  vi.stubGlobal("fetch", fetch);

  await expect(eightfoldSitemap("Qualcomm", "careers.qualcomm.com", "qualcomm.com").fetch()).resolves.toEqual([{
    id: "123",
    source: "eightfold",
    company: "Qualcomm",
    title: job.title,
    url,
    location: "San Diego, CA, United States",
    postedAt: "2026-09-18T00:00:00.000Z",
  }]);
  expect(fetch.mock.calls.map(([input]) => input)).toEqual([
    `${origin}/careers/sitemap.xml?domain=qualcomm.com`,
    url,
  ]);
});

it("keeps a healthy job when another sitemap job page returns 404", async () => {
  const origin = "https://careers.qualcomm.com";
  const stale = `${origin}/careers/job/123-marketing-internship`;
  const healthy = `${origin}/careers/job/456-marketing-internship`;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url === stale) return new Response(null, { status: 404 });
    if (url === healthy) {
      return new Response('<script type="application/ld+json">{"@type":"JobPosting","title":"Marketing Intern"}</script>');
    }
    return new Response(`<urlset><url><loc>${stale}</loc></url><url><loc>${healthy}</loc></url></urlset>`);
  }));

  const jobs = await eightfoldSitemap("Qualcomm", "careers.qualcomm.com", "qualcomm.com").fetch();
  expect(jobs.map((job) => job.url)).toEqual([healthy]);
});

it.each([
  { status: 429, headers: new Headers({ "retry-after": "10" }), attempts: 4 },
  { status: 403, headers: new Headers({ "cf-mitigated": "challenge" }), attempts: 1 },
])("rejects without starting more pages after HTTP $status throttling", async ({ status, headers, attempts }) => {
  vi.useFakeTimers();
  const origin = "https://careers.qualcomm.com";
  const sitemapUrl = `${origin}/careers/sitemap.xml?domain=qualcomm.com`;
  const pages = Array.from({ length: 6 }, (_, i) => `${origin}/careers/job/${i + 1}-marketing-internship`);
  const sitemap = `<urlset>${pages.map((url) => `<url><loc>${url}</loc></url>`).join("")}</urlset>`;
  const fetch = vi.fn(async (url: string) => {
    if (url === sitemapUrl) return new Response(sitemap);
    if (url === pages[0] || url === pages[5]) {
      return new Response('<script type="application/ld+json">{"@type":"JobPosting","title":"Marketing Intern"}</script>');
    }
    return new Response(null, { status, headers });
  });
  vi.stubGlobal("fetch", fetch);

  const scan = expect(eightfoldSitemap("Qualcomm", "careers.qualcomm.com", "qualcomm.com").fetch())
    .rejects.toMatchObject({
      message: expect.stringContaining(String(status)),
      jobs: [expect.objectContaining({ url: pages[0] })],
    });
  await vi.runAllTimersAsync();
  await scan;
  expect(fetch).not.toHaveBeenCalledWith(pages[5], expect.anything());
  expect(fetch.mock.calls.filter(([url]) => url === pages[1])).toHaveLength(attempts);
});

it("expands country codes so international internships do not pass the US filter", () => {
  const url = "https://careers.qualcomm.com/careers/job/123-business-development-intern";
  const html = `<script type="application/ld+json">{
    "@type": "JobPosting",
    "title": "Business Development Intern",
    "jobLocation": {"address": {"addressLocality": "México D.F.", "addressRegion": "CDMX", "addressCountry": "MX"}}
  }</script>`;
  const job = parseJobPosting(html, url, "Qualcomm");
  expect(job?.location).toBe("México D.F., Mexico");
  expect(classify(job!)).toEqual({ ok: false, why: "non-US" });
});

it("does not mistake Tamil Nadu's region code for a US state", () => {
  const url = "https://careers.qualcomm.com/careers/job/123-business-development-intern";
  const html = `<script type="application/ld+json">{
    "@type": "JobPosting",
    "title": "Business Development Intern",
    "jobLocation": {"address": {"addressLocality": "Chennai", "addressRegion": "TN", "addressCountry": "IN"}}
  }</script>`;
  const job = parseJobPosting(html, url, "Qualcomm");
  expect(classify(job!)).toEqual({ ok: false, why: "non-US" });
});
