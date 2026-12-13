import { expect, it } from "vitest";
import { filterSummary } from "../lib/ayu/tasks/visitPrepView";
import { NONE, summaryText, type Summary } from "../lib/plan/summary";

const sample: Summary = {
  profileName: "Sample", timeZone: "Asia/Kolkata", from: "", to: "", generatedAt: "", rangeLabel: "", generatedLabel: "",
  sections: ["Instructions", "Reports", "Review"].map(heading => ({
    heading, intro: "", groups: [{ heading, note: null, items: ["First", "Second"].map(text => ({ text, details: [heading + text] })) }],
  })),
};

it("filters by original positions, including duplicate text and hidden sections", () => {
  const edited = filterSummary(sample, new Set(["reports"]), new Set(["1:0:0"]));
  const text = summaryText(edited);
  expect(text).toContain("ReportsSecond");
  expect(text).not.toMatch(/ReportsFirst|Instructions|Review/i);
  expect(sample.sections[1].groups[0].items).toHaveLength(2);
  expect(filterSummary(sample, new Set(), new Set()).sections).toEqual([]);
});

it("shows the empty label without leaking removed details", () => {
  const text = summaryText(filterSummary(sample, new Set(["review"]), new Set(["2:0:0", "2:0:1"])));
  expect(text).toContain(NONE);
  expect(text).not.toMatch(/First|Second/);
});
