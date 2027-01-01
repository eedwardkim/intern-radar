import { describe, expect, it } from "vitest";
import { classifyOrie } from "./orie.js";
import type { RawJob } from "./types.js";

const NOW = new Date("2026-09-17T00:00:00Z");

function verdict(title: string, extra: Partial<RawJob> = {}) {
  return classifyOrie({ id: "1", source: "test", company: "Acme", title, url: "https://x", ...extra }, { now: NOW });
}

describe("classifyOrie", () => {
  it("keeps excluding Fall 2027 from the ORIE feed", () => {
    expect(verdict("Operations Research Intern - Fall 2027")).toEqual({ ok: false, why: "fall/winter term" });
  });

  it.each([
    ["Operations Research Intern, Summer 2027", "operations research"],
    ["Network Optimization Intern", "operations research"],
    ["Supply Chain Management Intern", "supply chain"],
    ["Global Supply Manager Intern", "supply chain"],
    ["Sales and Operations Planning Intern", "supply chain"],
    ["2027 Industrial Engineering Intern", "industrial & systems engineering"],
    ["Industrial and Systems Engineer Co-op - Summer 2027", "industrial & systems engineering"],
    ["Logistics Analyst Intern", "logistics"],
    ["Fulfillment Center Intern", "logistics"],
    ["Procurement Intern", "procurement"],
    ["Strategic Sourcing Intern", "procurement"],
    ["Demand Planning Intern", "inventory & demand planning"],
  ])("accepts core ORIE title %s", (title, reason) => {
    expect(verdict(title)).toMatchObject({ ok: true, job: { tier: "core", reason } });
  });

  it.each([
    "Operations Analyst Intern",
    "Business Analytics Intern",
    "Manufacturing Engineering Intern",
    "Process Engineer Intern",
    "Operations Intern",
    "Area Manager Intern",
  ])("accepts adjacent title %s", (title) => {
    expect(verdict(title)).toMatchObject({ ok: true, job: { tier: "adjacent" } });
  });

  it.each([
    "Investment Banking Summer Analyst Intern",
    "Quantitative Trading Intern",
    "Quantitative Research Intern - Operations Research",
    "Wealth Management Intern",
    "Asset Management Intern",
    "Corporate Finance Intern",
    "Supply Chain Finance Intern",
    "Accounting Operations Intern",
    "Treasury Operations Intern",
    "Securities Operations Intern",
  ])("rejects finance title %s", (title) => {
    expect(verdict(title)).toEqual({ ok: false, why: "finance" });
  });

  it.each([
    "Marketing Operations Intern",
    "Sales Operations Intern",
    "Software Engineer Intern, Supply Chain",
    "Machine Learning Intern - Logistics",
    "Mechanical Engineering Intern, Manufacturing",
    "IT Operations Intern",
    "Product Operations Intern",
    "Clinical Operations Intern",
    "Data Warehouse Intern",
    "Data Scientist Intern",
    "Category Manager Intern (TikTok Shop - Operations)",
    "Spacecraft Operations Automation Intern",
    "Platform User Operations Specialist Intern",
    "Supply Chain Analyst",
    "MBA Supply Chain Intern",
    "PhD Operations Research Intern",
  ])("rejects off-target title %s", (title) => {
    expect(verdict(title).ok).toBe(false);
  });

  it.each([
    "Embodied AI Engineer Intern - Advanced Intelligence - Real-World Manufacturing",
    "Manufacturing AI Engineering Intern",
    "AI/ML Engineer Intern, Manufacturing",
    "Artificial Intelligence Software Engineer Intern - Manufacturing",
  ])("rejects AI engineer title %s despite manufacturing", (title) => {
    expect(verdict(title)).toEqual({ ok: false, why: "software/ML" });
  });

  it("keeps ORIE roles that only mention AI", () => {
    expect(verdict("Supply Chain AI Co-op")).toMatchObject({ ok: true, job: { reason: "supply chain" } });
    expect(verdict("Industrial Engineering Intern - AI")).toMatchObject({ ok: true });
  });

  it("applies the shared season and location rules", () => {
    expect(verdict("Supply Chain Intern, Summer 2026").ok).toBe(false);
    expect(verdict("Supply Chain Intern", { location: "London, United Kingdom" }).ok).toBe(false);
  });

  it("marks core roles at tech, transportation and pharma companies as priority", () => {
    for (const company of ["Apple", "FedEx", "J.B. Hunt", "Pfizer", "Gilead Sciences", "Medtronic"]) {
      expect(verdict("Supply Chain Intern", { company })).toMatchObject({ ok: true, job: { priority: true } });
    }
    expect(verdict("Supply Chain Intern")).toMatchObject({ ok: true, job: { priority: false } });
    expect(verdict("Operations Intern", { company: "Pfizer" })).toMatchObject({ ok: true, job: { priority: false } });
  });

  it("blocks finance employers but not the pharma companies Edward blocks", () => {
    expect(verdict("Operations Intern", { company: "Goldman Sachs" })).toEqual({ ok: false, why: "blocked employer" });
    expect(verdict("Supply Chain Intern", { company: "Amgen", source: "jobright" }).ok).toBe(true);
    expect(verdict("Supply Chain Intern", { company: "Unknown Staffing", source: "simplify" }).ok).toBe(false);
  });
});
