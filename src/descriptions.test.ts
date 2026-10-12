import { describe, expect, it } from "vitest";
import { graduateOnlyRequirementSentence, isGraduateOnlyDescription } from "./descriptions.js";

describe("isGraduateOnlyDescription", () => {
  it("rejects explicit graduate enrollment requirements without an undergrad path", () => {
    expect(isGraduateOnlyDescription("Currently enrolled in MBA program")).toBe(true);
    expect(isGraduateOnlyDescription("Current MBA student with prior experience in product marketing")).toBe(true);
    expect(
      isGraduateOnlyDescription("<p>Currently enrolled in an <strong>MBA</strong> program.</p>"),
    ).toBe(true);
    expect(
      graduateOnlyRequirementSentence(
        "&lt;li&gt;Current MBA student with prior experience in product management.&lt;/li&gt;",
      ),
    ).toBe("Current MBA student with prior experience in product management.");
  });

  it("keeps descriptions that indicate an undergraduate path", () => {
    expect(isGraduateOnlyDescription("Currently enrolled in a bachelor's degree program")).toBe(false);
    expect(isGraduateOnlyDescription("Pursuing an undergraduate/graduate degree")).toBe(false);
    expect(isGraduateOnlyDescription("Pursuing a bachelor's or master's")).toBe(false);
    expect(isGraduateOnlyDescription("Currently enrolled in MBA program; pursuing a bachelor's degree")).toBe(
      false,
    );
  });
});
