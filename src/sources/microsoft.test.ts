import { describe, expect, it } from "vitest";
import { parseMicrosoftResults } from "./microsoft.js";

describe("parseMicrosoftResults", () => {
  it("maps positions from the PCSX response", () => {
    const jobs = parseMicrosoftResults({
      data: {
        positions: [
          {
            id: 10575248,
            name: "Program Manager Intern - Summer 2027",
            standardizedLocations: ["Redmond, WA, US"],
            positionUrl: "/careers/job/10575248",
          },
          {
            id: 10575249,
            name: "Product Marketing Intern - Summer 2027",
            standardizedLocations: ["Redmond, WA, US", "Mountain View, CA, US"],
            positionUrl: "/careers/job/10575249",
          },
        ],
      },
    });

    expect(jobs).toEqual([
      {
        id: "10575248",
        source: "microsoft",
        company: "Microsoft",
        title: "Program Manager Intern - Summer 2027",
        url: "https://apply.careers.microsoft.com/careers/job/10575248",
        location: "Redmond, WA, US",
      },
      {
        id: "10575249",
        source: "microsoft",
        company: "Microsoft",
        title: "Product Marketing Intern - Summer 2027",
        url: "https://apply.careers.microsoft.com/careers/job/10575249",
        location: "Redmond, WA, US | Mountain View, CA, US",
      },
    ]);
  });
});
