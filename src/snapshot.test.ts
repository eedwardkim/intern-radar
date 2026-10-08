import { describe, expect, it } from "vitest";
import { buildSnapshot } from "./snapshot.js";
import { fingerprint, key } from "./state.js";
import type { MatchedJob } from "./types.js";

const now = new Date("2026-10-03T12:00:00.000Z");

const job = (source: string, id: string, company: string, title: string): MatchedJob => ({
  source,
  id,
  company,
  title,
  url: `https://example.com/${id}`,
  tier: "core",
  priority: false,
  reason: "product marketing",
});

describe("buildSnapshot", () => {
  it("dedupes matching postings across sources, preferring employer boards", () => {
    const list = job("jobright", "listing", "Anduril", "Product Marketing Intern");
    const ats = job("greenhouse", "ats", "Anduril", "Product Marketing Intern");
    const snapshot = buildSnapshot([list, ats], {}, now);
    expect(snapshot.jobs).toHaveLength(1);
    expect(snapshot.jobs[0]).toMatchObject({
      key: "greenhouse:ats",
      source: "greenhouse",
      fp: fingerprint(ats),
    });
  });

  it("uses key, then fingerprint, then scan time for firstSeen", () => {
    const a = job("ashby", "a", "Alpha", "APMM Intern");
    const b = job("ashby", "b", "Beta", "APMM Intern");
    const c = job("ashby", "c", "Gamma", "APMM Intern");
    const snapshot = buildSnapshot(
      [c, b, a],
      { [key(a.source, a.id)]: "2026-09-01", [fingerprint(a)]: "2026-08-01", [fingerprint(b)]: "2026-09-02" },
      now,
    );
    expect(snapshot.jobs.map((entry) => [entry.key, entry.firstSeen])).toEqual([
      ["ashby:a", "2026-09-01"],
      ["ashby:b", "2026-09-02"],
      ["ashby:c", now.toISOString()],
    ]);
  });
});
