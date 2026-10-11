import { describe, expect, it } from "vitest";
import { dedupeMatchedJobs, normalizeJobUrl } from "./dedupe.js";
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

  it("retains ID query parameters when comparing URLs", () => {
    const first = job("greenhouse", "a", "Old title", "https://example.com/jobs?gh_jid=123&utm_source=list");
    const second = job("ashby", "b", "New title", "https://example.com/jobs?gh_jid=456");

    expect(dedupeMatchedJobs([first, second])).toHaveLength(2);
  });
});
