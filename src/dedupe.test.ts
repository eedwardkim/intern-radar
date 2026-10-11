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

  it("retains ID query parameters when comparing URLs", () => {
    const first = job("greenhouse", "a", "Old title", "https://example.com/jobs?gh_jid=123&utm_source=list");
    const second = job("ashby", "b", "New title", "https://example.com/jobs?gh_jid=456");

    expect(dedupeMatchedJobs([first, second])).toHaveLength(2);
  });
});
