import { describe, expect, it } from "vitest";
import { classify } from "./filter.js";
import { dedupeMatchedJobs, normalizeJobUrl, suppressListCopiesOfRejectedDirectJobs } from "./dedupe.js";
import type { MatchedJob } from "./types.js";

const job = (source: string, id: string, title: string, url: string): MatchedJob => ({
  source,
  id,
  company: "Acme",
  title,
  url,
  tier: "core",
  priority: false,
  reason: "product management",
});

describe("normalizeJobUrl", () => {
  it("removes tracking query strings and fragments", () => {
    expect(normalizeJobUrl("https://EXAMPLE.com/jobs/1/?utm_source=x#apply")).toBe("https://example.com/jobs/1");
  });

  it("keeps job IDs carried in gh_jid or token query parameters", () => {
    expect(normalizeJobUrl("https://example.com/jobs?gh_jid=123&utm_source=x")).toBe(
      "https://example.com/jobs?gh_jid=123",
    );
    expect(normalizeJobUrl("https://example.com/jobs?token=abc&source=list")).toBe(
      "https://example.com/jobs?token=abc",
    );
  });
});

describe("dedupeMatchedJobs", () => {
  it("dedupes by normalized URL and prefers a direct-source copy", () => {
    const list = job("jobright", "list", "Old title", "https://example.com/jobs/1?utm_source=list");
    const direct = job("greenhouse", "direct", "New title", "https://example.com/jobs/1");

    expect(dedupeMatchedJobs([list, direct])).toEqual([direct]);
  });

  it("dedupes normalized titles between list and direct sources", () => {
    const list = {
      ...job(
        "jobright",
        "list",
        "Product Management Intern, 2027 Summer U.S.",
        "https://jobs.example/listed/atlassian",
      ),
      company: "Atlassian",
    };
    const direct = {
      ...job("icims", "direct", "Product Management Intern", "https://careers.example/atlassian/26274"),
      company: "Atlassian",
    };

    expect(dedupeMatchedJobs([list, direct])).toEqual([direct]);
  });

  it("dedupes direct-source jobs with the same company-scoped numeric URL ID", () => {
    const first = {
      ...job(
        "greenhouse:coinbase",
        "first",
        "Associate Product Manager Intern",
        "https://boards.greenhouse.io/coinbase/jobs/8168322",
      ),
      company: "Coinbase",
    };
    const second = {
      ...job(
        "greenhouse-embed:coinbase",
        "second",
        "Associate Product Manager Intern - Multiple Teams",
        "https://job-boards.greenhouse.io/coinbase/jobs/8168322",
      ),
      company: "Coinbase",
    };

    expect(dedupeMatchedJobs([first, second])).toEqual([first]);
  });

  it("keeps distinct TikTok jobs with similar titles and different IDs", () => {
    const first = {
      ...job(
        "tiktok",
        "7669705525866383621",
        "Product Marketing Intern, Summer 2027",
        "https://lifeattiktok.com/search/7669705525866383621",
      ),
      company: "TikTok",
    };
    const second = {
      ...job(
        "tiktok",
        "7669705525866383622",
        "Product Marketing Intern, Summer 2028",
        "https://lifeattiktok.com/search/7669705525866383622",
      ),
      company: "TikTok",
    };

    expect(dedupeMatchedJobs([first, second])).toEqual([first, second]);
  });

  it("does not merge ambiguous NVIDIA title/location slugs with multiple requisitions", () => {
    const list = {
      ...job("simplify", "list", "Marketing Intern", "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Technical-Marketing-Intern---Summer-2027_JR2031938"),
      company: "NVIDIA",
    };
    const direct = ["893399358713", "893399358714"].map((id) => ({
      ...job("eightfold", id, "Technical Marketing Intern - Summer 2027", `https://jobs.nvidia.com/careers/job/${id}-technical-marketing-intern-summer-2027-us-ca-santa-clara?domain=nvidia.com`),
      company: "NVIDIA",
    }));

    expect(dedupeMatchedJobs([list, ...direct])).toEqual([list, ...direct]);
  });

  it("keeps both NVIDIA requisitions when a community title describes the wrong official posting", () => {
    const first = {
      ...job("eightfold", "893399358713", "Technical Marketing Intern - Summer 2027", "https://jobs.nvidia.com/careers/job/893399358713-technical-marketing-intern-summer-2027-us-ca-santa-clara?domain=nvidia.com"),
      company: "NVIDIA",
    };
    const second = {
      ...job("eightfold", "893399358714", "Global Marketing Intern - Summer 2027", "https://jobs.nvidia.com/careers/job/893399358714-global-marketing-intern-summer-2027-us-ca-santa-clara?domain=nvidia.com"),
      company: "NVIDIA",
    };
    const list = {
      ...job("simplify", "list", second.title, "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Technical-Marketing-Intern---Summer-2027_JR2031938"),
      company: "NVIDIA",
    };

    expect(dedupeMatchedJobs([first, second, list])).toEqual([first, second]);
  });

  it("does not throw on malformed NVIDIA posting URLs", () => {
    const malformed = { ...job("simplify", "bad", "Technical Marketing Intern", "https://[broken"), company: "NVIDIA" };
    expect(dedupeMatchedJobs([malformed])).toEqual([malformed]);
  });

  it("retains ID query parameters when comparing URLs", () => {
    const first = job("greenhouse", "a", "Old title", "https://example.com/jobs?gh_jid=123&utm_source=list");
    const second = job("ashby", "b", "New title", "https://example.com/jobs?gh_jid=456");

    expect(dedupeMatchedJobs([first, second])).toHaveLength(2);
  });
});

describe("suppressListCopiesOfRejectedDirectJobs", () => {
  it("drops TikTok list copies when the direct postings are MBA-only", () => {
    const direct = [
      {
        ...job(
          "tiktok",
          "7676283436713593093",
          "Product Manager Intern (Content and Service Ads) - 2027 Summer (MBA)",
          "https://www.lifeattiktok.com/search/7676283436713593093",
        ),
        company: "TikTok",
      },
      {
        ...job(
          "tiktok",
          "7669927344569764101",
          "Product Operations Intern (TikTok Shop Apps and API) - 2027 Summer (MBA)",
          "https://www.lifeattiktok.com/search/7669927344569764101",
        ),
        company: "TikTok",
      },
    ];
    const copies = direct.map((posting) => ({
      ...posting,
      source: "jobright",
      title: posting.title.replace(" (MBA)", ""),
      url: `${posting.url}?utm_source=jobright`,
    }));
    const unrelatedListCopy = {
      ...copies[0]!,
      id: "unrelated",
      title: "Product Manager Intern, Summer 2027",
      url: "https://www.lifeattiktok.com/search/7669927344569764102",
    };
    const all = [...copies, ...direct, unrelatedListCopy];

    for (const posting of direct) {
      expect(classify(posting, { now: new Date("2026-09-17T00:00:00Z") })).toEqual({
        ok: false,
        why: "graduate-degree only",
      });
    }

    expect(
      suppressListCopiesOfRejectedDirectJobs(all, (posting) =>
        classify(posting, { now: new Date("2026-09-17T00:00:00Z") }),
      ),
    ).toEqual([...direct, unrelatedListCopy]);
  });
});
