import { describe, expect, it } from "vitest";
import { classify, targetYear } from "./filter.js";
import { isPriority, isVettedEmployer } from "./priority.js";
import type { RawJob } from "./types.js";

const NOW = new Date("2026-09-17T00:00:00Z");

function job(title: string, extra: Partial<RawJob> = {}): RawJob {
  return { id: "1", source: "test", company: "Acme", title, url: "https://x", ...extra };
}

function verdict(title: string, extra: Partial<RawJob> = {}) {
  return classify(job(title, extra), { now: NOW });
}

describe("targetYear", () => {
  it("rolls over to next year after June", () => {
    expect(targetYear(new Date("2026-09-01"))).toBe(2027);
    expect(targetYear(new Date("2027-02-01"))).toBe(2027);
    expect(targetYear(new Date("2027-07-01"))).toBe(2028);
  });
});

describe("classify", () => {
  it("accepts core roles", () => {
    for (const t of [
      "Product Marketing Intern",
      "APMM Intern",
      "Go-To-Market Intern, Summer 2027",
      "Growth Marketing Intern (Summer 2027)",
    ]) {
      const v = verdict(t);
      expect(v.ok, t).toBe(true);
      if (v.ok) expect(v.job.tier).toBe("core");
    }
  });

  it("accepts adjacent roles as adjacent", () => {
    for (const t of [
      "Associate Product Manager (APM) Intern - Summer 2027",
      "Product Manager Intern - Summer 2027",
      "Product Intern - Summer 2027",
      "Business Development Intern",
      "Strategy & Operations Intern",
    ]) {
      const v = verdict(t);
      expect(v.ok, t).toBe(true);
      if (v.ok) expect(v.job.tier).toBe("adjacent");
    }
  });

  it("makes marketing the must-apply lane and keeps product management adjacent", () => {
    const cases: Array<{
      title: string;
      company: string;
      tier: "core" | "adjacent";
      reason: string;
      priority: boolean;
      location?: string;
    }> = [
      {
        title: "Marketing Intern, Summer 2027",
        company: "Google",
        tier: "core",
        reason: "marketing",
        priority: true,
        location: "Mountain View, CA",
      },
      {
        title: "Product Manager Intern - Summer 2027",
        company: "Google",
        tier: "adjacent",
        reason: "product management",
        priority: false,
      },
      {
        title: "Growth Marketing Intern (Summer 2027)",
        company: "Robinhood",
        tier: "core",
        reason: "marketing",
        priority: true,
      },
      {
        title: "Growth Product Manager Intern",
        company: "Stripe",
        tier: "adjacent",
        reason: "product management",
        priority: false,
      },
      {
        title: "Integrated Marketing & Promotion Manager Intern",
        company: "TikTok",
        tier: "core",
        reason: "marketing",
        priority: true,
      },
      {
        title: "Associate Product Marketing Manager BS/MS Intern, 2027",
        company: "Google",
        tier: "core",
        reason: "product marketing",
        priority: true,
        location: "Mountain View, CA, USA",
      },
      {
        title: "Brand Intern, Summer 2027",
        company: "Google",
        tier: "core",
        reason: "brand",
        priority: true,
      },
      {
        title: "Growth Intern, Summer 2027",
        company: "Google",
        tier: "core",
        reason: "growth",
        priority: true,
      },
    ];

    for (const expected of cases) {
      const actual = verdict(expected.title, {
        company: expected.company,
        ...(expected.location ? { location: expected.location } : {}),
      });
      expect(actual.ok, expected.title).toBe(true);
      if (actual.ok) {
        expect(actual.job.tier).toBe(expected.tier);
        expect(actual.job.reason).toBe(expected.reason);
        expect(actual.job.priority).toBe(expected.priority);
      }
    }
  });

  it("classifies social media and selected content roles as marketing", () => {
    const nuro = verdict("Social Media Intern", {
      id: "8222063",
      company: "Nuro",
      source: "greenhouse",
      url: "https://nuro.ai/careersitem?gh_jid=8222063",
      location: "Mountain View, California (HQ)",
      greenhouseBoard: "nuro",
    });
    const contentCreator = verdict("Content Creator Intern (Summer 2027)");
    const influencer = verdict("Influencer Marketing Intern");

    for (const [actual, title] of [
      [nuro, "Social Media Intern"],
      [contentCreator, "Content Creator Intern (Summer 2027)"],
      [influencer, "Influencer Marketing Intern"],
    ] as const) {
      expect(actual.ok, title).toBe(true);
      if (actual.ok) {
        expect(actual.job.tier).toBe("core");
        expect(actual.job.reason).toBe("marketing");
      }
    }
  });

  it("keeps PM titles adjacent when marketing or brand appears in the team name", () => {
    for (const { title, company } of [
      {
        title: "Creative Product Manager Intern (International Advertising - Creative and Brand Innovation)",
        company: "TikTok",
      },
      {
        title: "Product Manager Intern, Marketing Technology",
        company: "Google",
      },
    ]) {
      const actual = verdict(title, { company });
      expect(actual.ok, title).toBe(true);
      if (actual.ok) {
        expect(actual.job.reason).toBe("product management");
        expect(actual.job.tier).toBe("adjacent");
        expect(actual.job.priority).toBe(false);
      }
    }
  });

  it("prioritizes business undergraduate marketing programs", () => {
    const businessIntern = verdict("Business Undergraduate Intern, Summer 2027", {
      company: "Google",
      location: "Mountain View, CA, USA",
    });
    expect(businessIntern.ok).toBe(true);
    if (businessIntern.ok) {
      expect(businessIntern.job.tier).toBe("core");
      expect(businessIntern.job.reason).toBe("marketing program");
      expect(businessIntern.job.priority).toBe(true);
    }
  });

  it("prioritizes Apple's term-less business undergrad umbrella internship", () => {
    const umbrella = verdict("Business, Marketing & Creative Undergrad Internships", {
      company: "Apple",
      location: "United States of America",
    });
    expect(umbrella.ok).toBe(true);
    if (umbrella.ok) {
      expect(umbrella.job.tier).toBe("core");
      expect(umbrella.job.reason).toBe("marketing program");
      expect(umbrella.job.priority).toBe(true);
    }
  });

  it("rejects graduate-only business and non-US BS/MS roles", () => {
    expect(verdict("Business Program Manager MBA Intern, 2027")).toEqual({
      ok: false,
      why: "graduate-degree only",
    });
    expect(
      verdict("New Business Sales BS/MS Intern, 2027 (Multiple Languages)", {
        company: "Google",
        location: "Dublin",
      }),
    ).toEqual({ ok: false, why: "non-US" });
  });

  it("rejects non-internships", () => {
    expect(verdict("Product Marketing Manager")).toEqual({ ok: false, why: "not an internship" });
    expect(verdict("Senior Manager, International Marketing").ok).toBe(false);
  });

  it("rejects UGC / creator / ambassador bait", () => {
    for (const t of [
      "UGC Marketing Intern",
      "Brand Ambassador Internship",
      "Marketing Intern - Unpaid",
    ]) {
      expect(verdict(t).ok, t).toBe(false);
    }
    expect(verdict("Creator Intern").ok).toBe(false);
    expect(verdict("Creator Strategy Intern").ok).toBe(false);
  });

  it("rejects technical roles that only match an adjacent keyword", () => {
    expect(verdict("Quantitative Strategy Developer Intern").ok).toBe(false);
    expect(verdict("Product Design Intern").ok).toBe(false);
    expect(verdict("Product Design Intern (2027)").ok).toBe(false);
    expect(verdict("Software Engineer Intern, Content Platform").ok).toBe(false);
    expect(verdict("Unified Communications Technology Engineering Intern").ok).toBe(false);
    expect(verdict("Data Science Intern - Strategy & Analytics").ok).toBe(false);
    expect(verdict("Data Scientist, Product Intern, MS, Summer 2027").ok).toBe(false);
    expect(verdict("Backend Software Engineer Intern - Innovative Growth", { company: "TikTok" })).toEqual({
      ok: false,
      why: "engineering",
    });
    expect(
      verdict("2027 Summer Intern, MS/PhD, Quantitative UX Researcher, Growth", { company: "Waymo" }).ok,
    ).toBe(false);
  });

  it("keeps product roles passing technical checks and demotes PM to adjacent", () => {
    expect(verdict("Product Management Intern - Energy Engineering").ok).toBe(true);
    expect(verdict("Technical Product Manager Intern").ok).toBe(true);
    const pmt = verdict("Product Manager Technical (PMT) Intern - Summer 2027", { company: "Amazon" });
    expect(pmt.ok && pmt.job.tier).toBe("adjacent");
    expect(pmt.ok && pmt.job.priority).toBe(false);
  });

  it("classifies technical marketing roles without admitting other technical roles", () => {
    const nvidia = verdict("Enterprise Platform Technical Marketing Engineer Intern - Summer 2027", {
      id: "JR2025907",
      company: "NVIDIA",
      source: "workday",
      url: "https://nvidia.wd5.myworkdayjobs.com/en-US/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Enterprise-Platform-Technical-Marketing-Engineer-Intern---Summer-2027_JR2025907",
      location: "US, CA, Santa Clara",
      postedAt: "2026-10-13T09:50:21.596Z",
    });
    expect(nvidia.ok).toBe(true);
    if (nvidia.ok) {
      expect(nvidia.job.tier).toBe("core");
      expect(nvidia.job.reason).toBe("marketing");
      expect(nvidia.job.priority).toBe(true);
    }
    expect(verdict("Software Engineer Intern, Marketing Platform")).toEqual({
      ok: false,
      why: "engineering",
    });
    expect(verdict("Marketing Data Scientist Intern")).toEqual({
      ok: false,
      why: "data science",
    });
  });

  it("rejects new-grad and graduate-degree-only roles", () => {
    expect(verdict("Product Manager, New Grad 2027 Intern")).toEqual({ ok: false, why: "new grad" });
    expect(verdict("Product Growth Intern (MBA), Summer 2027")).toEqual({
      ok: false,
      why: "graduate-degree only",
    });
    for (const title of [
      "Brand Management Intern (MBA - Summer 2027)",
      "MBA Intern",
      "PhD Product Intern",
      "Ph.D. Product Intern",
      "Masters Product Intern",
      "Senior Associate Intern - Summer 2027",
      "Sr. Associate Brand Manager Intern",
      "Senior Associate BS/MS Intern",
      "MS Intern",
      "Graduate Intern",
      "Doctoral Product Intern",
    ]) {
      expect(verdict(title), title).toEqual({ ok: false, why: "graduate-degree only" });
    }
    expect(verdict("Communications Intern - Year Round Internship in NY")).toEqual({
      ok: false,
      why: "year-round",
    });
  });

  it("accepts undergrad-eligible BS/MS product roles", () => {
    const apmm = verdict("Associate Product Marketing Manager BS/MS Intern, 2027", {
      company: "Google",
      location: "Mountain View, CA, USA",
    });
    expect(apmm.ok).toBe(true);
    if (apmm.ok) {
      expect(apmm.job.tier).toBe("core");
      expect(apmm.job.reason).toBe("product marketing");
      expect(apmm.job.priority).toBe(true);
    }

    const apm = verdict("Associate Product Manager BS/MS Intern, 2027", { company: "Google" });
    expect(apm.ok).toBe(true);
    if (apm.ok) {
      expect(apm.job.tier).toBe("adjacent");
      expect(apm.job.reason).toBe("product management");
      expect(apm.job.priority).toBe(false);
    }

    expect(
      verdict("BS/MS Product Marketing Intern", { company: "Unvetted Employer", source: "jobright" }),
    ).toEqual({ ok: false, why: "unvetted employer (list source)" });
  });

  it("accepts Microsoft roles with US-suffix locations as priority", () => {
    const microsoft = verdict("Product Marketing Manager Intern", {
      company: "Microsoft",
      location: "Redmond, WA, US",
    });
    expect(microsoft.ok).toBe(true);
    if (microsoft.ok) expect(microsoft.job.priority).toBe(true);
  });

  it("vets list-source employers against priority and direct-company sets", () => {
    const electro = verdict("NIL Athlete Relations & Brand Marketing Intern", {
      company: "Electro",
      source: "jobright",
    });
    expect(electro).toEqual({ ok: false, why: "unvetted employer (list source)" });

    const robinhood = verdict("NIL Athlete Relations & Brand Marketing Intern", {
      company: "Robinhood",
      source: "simplify",
    });
    expect(robinhood.ok).toBe(true);

    expect(
      verdict("Marketing Intern", { company: "The Clorox Company", source: "jobright" }),
    ).toEqual({ ok: false, why: "unvetted employer (list source)" });
    expect(verdict("Marketing Intern", { company: "Hightouch, Inc.", source: "simplify" }).ok).toBe(true);
    expect(verdict("Marketing Intern", { company: "Electro", source: "greenhouse" }).ok).toBe(true);
  });

  it("blocks removed employers from every source", () => {
    expect(verdict("Marketing Intern", { company: "Intel", source: "greenhouse" })).toEqual({
      ok: false,
      why: "blocked employer",
    });
    expect(verdict("Marketing Intern", { company: "The Intel, Inc.", source: "jobright" })).toEqual({
      ok: false,
      why: "blocked employer",
    });
    expect(isVettedEmployer("Intel")).toBe(false);
  });

  it("marks only top-tier companies and priority role reasons", () => {
    const google = verdict("Associate Product Marketing Manager Intern, Summer 2027", { company: "Google" });
    expect(google.ok && google.job.tier).toBe("core");
    expect(google.ok && google.job.priority).toBe(true);

    const ibotta = verdict("D2C Marketing Intern (Summer 2027)", { company: "Ibotta" });
    expect(ibotta.ok && ibotta.job.priority).toBe(false);
    expect(isPriority("Scale AI", "growth")).toBe(true);
    expect(isPriority("Uline", "product management")).toBe(false);
    expect(isPriority("Google", "strategy & ops")).toBe(false);
  });

  it("rejects off-season and stale cycles", () => {
    expect(verdict("Marketing Intern - Fall 2026")).toEqual({ ok: false, why: "fall/winter term" });
    expect(verdict("Marketing Intern (Summer 2026)")).toEqual({ ok: false, why: "stale cycle (2026)" });
    expect(verdict("Marketing Intern - Fall 2026 / Summer 2027").ok).toBe(true);
    expect(verdict("Marketing Intern", { description: "Fall 2026" }).ok).toBe(false);
    expect(verdict("Marketing Intern", { description: "Summer 2026" }).ok).toBe(false);
    expect(verdict("Marketing Intern", { description: "Summer 2027" }).ok).toBe(true);
  });

  it("accepts NVIDIA's Fall 2027 technical marketing internship", () => {
    const nvidia = verdict("Physical AI Technical Marketing Engineering Intern, Events and Program - Fall 2027", {
      id: "JR2028152",
      company: "NVIDIA",
      source: "workday",
      url: "https://nvidia.wd5.myworkdayjobs.com/NVIDIAExternalCareerSite/job/US-CA-Santa-Clara/Physical-AI-Technical-Marketing-Engineering-Intern--Events-and-Program---Fall-2027_JR2028152",
      location: "US, CA, Santa Clara",
    });
    expect(nvidia).toMatchObject({ ok: true, job: { tier: "core", reason: "marketing", priority: true } });
  });

  it("allows explicit Fall 2027 for the full year without allowing other off-season terms", () => {
    expect(classify(job("Product Management Intern - Autumn 2027"), { now: new Date("2027-08-01") }))
      .toMatchObject({ ok: true, job: { tier: "adjacent", reason: "product management" } });
    expect(classify(job("Marketing Intern", { description: "The internship starts in Fall 2027." }), {
      now: new Date("2027-08-01"),
    }).ok).toBe(true);
    expect(classify(job("Marketing Intern - Fall 2027"), { now: new Date("2028-01-01") }).ok).toBe(false);
    for (const term of ["Fall", "Fall 2028", "Winter 2027"]) {
      expect(verdict(`Marketing Intern - ${term}`)).toEqual({ ok: false, why: "fall/winter term" });
    }
  });

  it("ignores prose mentions of 'fall' and years in descriptions", () => {
    expect(verdict("Marketing Intern", { description: "Responsibilities may fall under several teams. Founded in 2015." }).ok).toBe(true);
  });

  it("filters non-US locations unless a US hint is present", () => {
    expect(verdict("Marketing Intern", { location: "London, UK" }).ok).toBe(false);
    expect(verdict("Marketing Intern", { location: "Bangalore, India" }).ok).toBe(false);
    expect(verdict("Product Management Intern (2027) - Belgrade", { company: "Databricks" })).toEqual({
      ok: false,
      why: "non-US",
    });
    expect(verdict("Marketing Intern", { location: "Belgrade, Serbia" })).toEqual({ ok: false, why: "non-US" });
    expect(
      verdict("Marketing Intern", { url: "https://example.com/job/Amsterdam/marketing-intern" }),
    ).toEqual({ ok: false, why: "non-US" });
    expect(verdict("Marketing Intern", { url: "https://example.com/job/Luxembourg/marketing-intern" }).ok).toBe(false);
    expect(verdict("Marketing Intern", { url: "https://example.com/job/Milano/marketing-intern" }).ok).toBe(false);
    expect(verdict("Marketing Intern", { location: "Toronto, Canada" })).toEqual({ ok: false, why: "non-US" });
    expect(verdict("Marketing Intern", { location: "GT - Guatemala City, Guatemala" })).toEqual({
      ok: false,
      why: "non-US",
    });
    expect(verdict("Marketing Intern", { location: "Central, HK" })).toEqual({ ok: false, why: "non-US" });
    for (const location of [
      "Guatemala City, Guatemala",
      "San José, Costa Rica",
      "Lima, Peru",
      "Panama City, Panama",
      "Santo Domingo, Dominican Republic",
      "Quito, Ecuador",
      "Montevideo, Uruguay",
    ]) {
      expect(verdict("Marketing Intern", { location }), location).toEqual({ ok: false, why: "non-US" });
    }
    expect(verdict("Marketing Intern", { location: "USA - CA - Pleasanton" }).ok).toBe(true);
    expect(verdict("Marketing Intern", { location: "San Juan, Puerto Rico" }).ok).toBe(true);
    expect(verdict("Marketing Intern", { location: "Bellevue, Washington; Mountain View, California" }).ok).toBe(true);
    expect(verdict("Marketing Intern", { location: "London, UK; New York, NY" }).ok).toBe(true);
    expect(verdict("Marketing Intern", { location: "Remote" }).ok).toBe(true);
    expect(verdict("Marketing Intern", { location: "Warsaw, IN" }).ok).toBe(true);
    expect(classify(job("Marketing Intern", { location: "Toronto, Canada" }), { now: NOW, allowNonUS: true }).ok).toBe(true);
  });
});
