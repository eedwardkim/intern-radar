import { describe, expect, it } from "vitest";
import { classify } from "../filter.js";
import { parseGoogleResults } from "./google.js";

describe("parseGoogleResults", () => {
  it("reads the card's visible locations before the job link", () => {
    const html = `<li class="lLd3Je"><h3>APMM</h3><span class="r0wTof ">Dublin, Ireland</span>` +
      `<span class="r0wTof p3oCrc">; Hamburg, Germany</span>` +
      `<a href="jobs/results/123-apmm-intern?q=intern" aria-label="Learn more about APMM Intern, 2027"></a>` +
      `</li><li class="lLd3Je"><span class="r0wTof ">Mountain View, CA, USA</span>` +
      `<a href="jobs/results/456-product-intern?q=intern" aria-label="Learn more about Product Marketing Intern, 2027"></a></li>`;
    const jobs = parseGoogleResults(html);
    expect(jobs.map((j) => j.location)).toEqual(["Dublin, Ireland | Hamburg, Germany", "Mountain View, CA, USA"]);
    expect(classify(jobs[0]!).ok).toBe(false);
    expect(classify(jobs[1]!).ok).toBe(true);
  });
});
