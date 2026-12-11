import { describe, expect, it } from "vitest";
import { GUIDES, getGuide } from "@/lib/civic/guides";
import { checklistHrefForScheme, evaluateAgePrecheck, loadSchemeGuides } from "@/lib/civic/schemes";
import { schemes } from "@/lib/i18n/messages/schemes";

describe("scheme guides", () => {
  it("reports guides missing from the verified corpus", () => {
    const result = loadSchemeGuides();
    expect(result.covered.map(({ id }) => id)).toEqual(["pm-jay", "ayushman-vay-vandana", "kasp-karunya", "esanjeevani"]);
    expect(result.notCoveredIds).toEqual(["abha"]);
    const optional = getGuide("esanjeevani");
    if (!optional) throw new Error("Missing eSanjeevani guide");
    expect(loadSchemeGuides([...GUIDES, { ...optional, id: "abha" }]).notCoveredIds).toEqual([]);
    expect(loadSchemeGuides(GUIDES.filter(({ id }) => id !== "esanjeevani")).notCoveredIds).toEqual(["abha", "esanjeevani"]);
  });

  it("links only the three schemes covered by the shared paperwork checklist", () => {
    for (const id of ["pm-jay", "ayushman-vay-vandana", "kasp-karunya"]) {
      expect(checklistHrefForScheme(id)).toBe("/checklists?checklist=pmjay-kasp-paperwork");
    }
    expect(checklistHrefForScheme("esanjeevani")).toBeNull();
    expect(checklistHrefForScheme("abha")).toBeNull();
  });

  it("keeps every guide block tied to a verification date and source", () => {
    for (const guide of loadSchemeGuides().covered) {
      expect(guide.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const { blocks } of guide.sections) {
        for (const block of blocks) {
          expect(block.sourceIds.length).toBeGreaterThan(0);
          expect(block.sourceIds.every((id) => guide.sources.some((source) => source.id === id))).toBe(true);
        }
      }
    }
    expect(Object.values(schemes.en).join(" ")).not.toMatch(/you are eligible|you qualify|guaranteed|apply now/i);
  });
});

describe("offline age pre-check", () => {
  it.each([
    [69, "under_70_check_other_schemes"],
    [70, "age_70_plus_national"],
    [75, "age_70_plus_national"],
    [null, "incomplete"],
    [-1, "incomplete"],
    [NaN, "incomplete"],
    [69.5, "incomplete"],
  ] as const)("checks age %s against the national rule in both state choices", (ageYears, outcome) => {
    for (const state of ["kerala", "other"] as const) {
      expect(evaluateAgePrecheck({ ageYears, state }).outcome).toBe(outcome);
    }
  });

  it("asks for a state and returns exact cited Kerala caveats", () => {
    expect(evaluateAgePrecheck({ ageYears: 70, state: null })).toEqual({ outcome: "incomplete", evidence: [] });
    const kerala = evaluateAgePrecheck({ ageYears: 70, state: "kerala" });
    expect(kerala.evidence.map(({ block }) => block.id)).toEqual([
      "ayushman-vay-vandana.what.1", "ayushman-vay-vandana.kerala_status.1", "kasp-karunya.eligibility.1",
    ]);
    expect(kerala.evidence[1]?.block.caveat).toContain("Verify with the State Health Agency");
    for (const { block, sources, lastVerified, guideId } of kerala.evidence) {
      const guide = getGuide(guideId);
      if (!guide) throw new Error(`Missing guide ${guideId}`);
      expect(guide.sections.flatMap(({ blocks }) => blocks)).toContain(block);
      expect(sources.map(({ id }) => id)).toEqual(block.sourceIds);
      expect(lastVerified).toBe(guide.lastVerified);
    }
    expect(evaluateAgePrecheck({ ageYears: 70, state: "other" }).evidence.map(({ block }) => block.id))
      .toEqual(["ayushman-vay-vandana.what.1"]);
  });
});
