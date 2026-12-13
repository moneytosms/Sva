import { describe, expect, it } from "vitest";
import type { Suggestion } from "../lib/consultation/extract";
import {
  compareSources,
  fieldValue,
  medicineKey,
  type Resolution,
  resolutionStillValid,
} from "../lib/consultation/reconcile";
import { EMPTY_FORM, type MedField, type MedForm } from "../lib/plan/medication";

function makeSuggestion(
  id: string,
  form: Partial<MedForm>,
  ambiguous: { field: MedField; quote: string }[] = [],
): Suggestion {
  return {
    id,
    form: { ...EMPTY_FORM, ...form },
    evidence: {},
    ambiguous,
  };
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.freeze(value);
    for (const key of Object.keys(value as Record<string, unknown>)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

describe("medicineKey", () => {
  it("normalizes NFC, trims, lowercases, and collapses inner whitespace", () => {
    expect(medicineKey("  Metformin   HCl\tXR  ")).toBe("metformin hcl xr");
    expect(medicineKey(" metformin ")).toBe("metformin");
    expect(medicineKey("Cafe\u0301")).toBe(medicineKey("Caf\u00e9"));
  });

  it("does not transliterate or fuzzy match", () => {
    expect(medicineKey("Metformin")).not.toBe(medicineKey("മെറ്റ്ഫോർമിൻ"));
    expect(medicineKey("Metformin")).not.toBe(medicineKey("Metformn"));
  });
});

describe("fieldValue", () => {
  it("returns null for empty fields including EMPTY_FORM default units", () => {
    const s = makeSuggestion("s1", {});
    for (const field of [
      "name",
      "strength",
      "dose",
      "frequency",
      "weekday",
      "mealTiming",
      "explicitTimes",
      "startDate",
    ] as const) {
      expect(fieldValue(s, field)).toBeNull();
    }
  });

  it("returns trimmed display values for populated fields", () => {
    const s = makeSuggestion("s1", {
      name: "  Metformin  ",
      strengthValue: " 500 ",
      strengthUnit: " mg ",
      doseValue: "1",
      doseUnit: "tablet",
      frequency: "daily",
      weekday: "mon",
      mealRelation: "after",
      meal: "breakfast",
      times: " 08:00, 20:00 ",
      startDate: " 2026-12-01 ",
    });
    expect(fieldValue(s, "name")).toBe("Metformin");
    expect(fieldValue(s, "strength")).toBe("500 mg");
    expect(fieldValue(s, "dose")).toBe("1 tablet");
    expect(fieldValue(s, "frequency")).toBe("daily");
    expect(fieldValue(s, "weekday")).toBe("mon");
    expect(fieldValue(s, "mealTiming")).toBe("after breakfast");
    expect(fieldValue(s, "explicitTimes")).toBe("08:00, 20:00");
    expect(fieldValue(s, "startDate")).toBe("2026-12-01");
  });

  it("returns null for an ambiguous field even if form has text", () => {
    const s = makeSuggestion(
      "s1",
      { name: "Metformin", frequency: "daily" },
      [{ field: "frequency", quote: "once or twice" }],
    );
    expect(fieldValue(s, "frequency")).toBeNull();
  });
});

describe("compareSources", () => {
  it("pairs 'Metformin' and ' metformin ' by key, but does not pair 'Metformin' with 'മെറ്റ്ഫോർമിൻ'", () => {
    const paired = compareSources(
      [makeSuggestion("v1", { name: "Metformin" })],
      [makeSuggestion("d1", { name: " metformin " })],
    );
    expect(paired).toHaveLength(1);
    expect(paired[0]).toMatchObject({
      key: "metformin",
      visitId: "v1",
      documentId: "d1",
    });

    const unpaired = compareSources(
      [makeSuggestion("v1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" })],
      [makeSuggestion("d1", { name: "മെറ്റ്ഫോർമിൻ", strengthValue: "500", strengthUnit: "mg" })],
    );
    expect(unpaired).toHaveLength(2);
    expect(unpaired[0]).toEqual({
      key: "metformin",
      visitId: "v1",
      documentId: null,
      outcome: "only_visit",
      fields: [
        { field: "name", visit: "Metformin", document: null, outcome: "only_visit" },
        { field: "strength", visit: "500 mg", document: null, outcome: "only_visit" },
      ],
    });
    expect(unpaired[1]).toEqual({
      key: "മെറ്റ്ഫോർമിൻ",
      visitId: null,
      documentId: "d1",
      outcome: "only_document",
      fields: [
        { field: "name", visit: null, document: "മെറ്റ്ഫോർമിൻ", outcome: "only_document" },
        { field: "strength", visit: null, document: "500 mg", outcome: "only_document" },
      ],
    });
  });

  it("reports agree for matching strength and conflict for differing strength", () => {
    const agreed = compareSources(
      [makeSuggestion("v1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" })],
      [makeSuggestion("d1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" })],
    );
    expect(agreed[0]).toEqual({
      key: "metformin",
      visitId: "v1",
      documentId: "d1",
      outcome: "agree",
      fields: [
        { field: "name", visit: "Metformin", document: "Metformin", outcome: "agree" },
        { field: "strength", visit: "500 mg", document: "500 mg", outcome: "agree" },
      ],
    });

    const differed = compareSources(
      [makeSuggestion("v1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" })],
      [makeSuggestion("d1", { name: "Metformin", strengthValue: "1000", strengthUnit: "mg" })],
    );
    expect(differed[0].outcome).toBe("conflict");
    expect(differed[0].fields).toEqual([
      { field: "name", visit: "Metformin", document: "Metformin", outcome: "agree" },
      { field: "strength", visit: "500 mg", document: "1000 mg", outcome: "differ" },
    ]);
  });

  it("reports only_document when strength is only in the document and keeps medicine agree if nothing differs", () => {
    const result = compareSources(
      [makeSuggestion("v1", { name: "Metformin" })],
      [makeSuggestion("d1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" })],
    );
    expect(result[0]).toEqual({
      key: "metformin",
      visitId: "v1",
      documentId: "d1",
      outcome: "agree",
      fields: [
        { field: "name", visit: "Metformin", document: "Metformin", outcome: "agree" },
        { field: "strength", visit: null, document: "500 mg", outcome: "only_document" },
      ],
    });
  });

  it("reports unclear and medicine conflict when visit frequency is ambiguous", () => {
    const withDocFreq = compareSources(
      [makeSuggestion("v1", { name: "Metformin" }, [{ field: "frequency", quote: "once or twice" }])],
      [makeSuggestion("d1", { name: "Metformin", frequency: "daily" })],
    );
    expect(withDocFreq[0].outcome).toBe("conflict");
    expect(withDocFreq[0].fields).toEqual([
      { field: "name", visit: "Metformin", document: "Metformin", outcome: "agree" },
      { field: "frequency", visit: null, document: "daily", outcome: "unclear" },
    ]);

    const withoutDocFreq = compareSources(
      [makeSuggestion("v1", { name: "Metformin" }, [{ field: "frequency", quote: "once or twice" }])],
      [makeSuggestion("d1", { name: "Metformin" })],
    );
    expect(withoutDocFreq[0].outcome).toBe("conflict");
    expect(withoutDocFreq[0].fields).toEqual([
      { field: "name", visit: "Metformin", document: "Metformin", outcome: "agree" },
      { field: "frequency", visit: null, document: null, outcome: "unclear" },
    ]);
  });

  it("orders visit items first in visit order, then document-only items in document order", () => {
    const result = compareSources(
      [
        makeSuggestion("v1", { name: "Atorvastatin" }),
        makeSuggestion("v2", { name: "Metformin" }),
      ],
      [
        makeSuggestion("d1", { name: "Amlodipine" }),
        makeSuggestion("d2", { name: "Metformin" }),
        makeSuggestion("d3", { name: "Glimepiride" }),
      ],
    );
    expect(result.map((item) => [item.key, item.outcome])).toEqual([
      ["atorvastatin", "only_visit"],
      ["metformin", "agree"],
      ["amlodipine", "only_document"],
      ["glimepiride", "only_document"],
    ]);
  });

  it("does not pair suggestions with missing names", () => {
    const result = compareSources(
      [makeSuggestion("v1", { strengthValue: "500", strengthUnit: "mg" })],
      [makeSuggestion("d1", { strengthValue: "500", strengthUnit: "mg" })],
    );
    expect(result).toHaveLength(2);
    expect(result[0].outcome).toBe("only_visit");
    expect(result[1].outcome).toBe("only_document");
  });

  it("does not mutate frozen inputs", () => {
    const visit = deepFreeze([
      makeSuggestion("v1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" }),
    ]);
    const doc = deepFreeze([
      makeSuggestion("d1", { name: "Metformin", strengthValue: "1000", strengthUnit: "mg" }),
      makeSuggestion("d2", { name: "Amlodipine", doseValue: "1", doseUnit: "tablet" }),
    ]);
    const result = compareSources(visit, doc);
    expect(result).toHaveLength(2);
    expect(visit[0].form.name).toBe("Metformin");
    expect(doc[1].form.name).toBe("Amlodipine");
  });
});

describe("resolutionStillValid", () => {
  const baseComparison = compareSources(
    [makeSuggestion("v1", { name: "Metformin", strengthValue: "500", strengthUnit: "mg" })],
    [makeSuggestion("d1", { name: "Metformin", strengthValue: "1000", strengthUnit: "mg" })],
  );

  const baseResolution: Resolution = deepFreeze({
    key: "metformin",
    field: "strength",
    chosen: "visit",
    value: "500 mg",
    visitRevision: 1,
    documentVersion: "doc-v1",
  });

  it("returns true when revision, version, and chosen value match", () => {
    const now = deepFreeze({
      visitRevision: 1,
      documentVersion: "doc-v1",
      current: baseComparison,
    });
    expect(resolutionStillValid(baseResolution, now)).toBe(true);
  });

  it("returns false when visit revision changes", () => {
    expect(
      resolutionStillValid(baseResolution, {
        visitRevision: 2,
        documentVersion: "doc-v1",
        current: baseComparison,
      }),
    ).toBe(false);
  });

  it("returns false when document version changes or becomes null", () => {
    expect(
      resolutionStillValid(baseResolution, {
        visitRevision: 1,
        documentVersion: "doc-v2",
        current: baseComparison,
      }),
    ).toBe(false);
    expect(
      resolutionStillValid(baseResolution, {
        visitRevision: 1,
        documentVersion: null,
        current: baseComparison,
      }),
    ).toBe(false);
  });

  it("returns false when the chosen side value changes or disappears", () => {
    const changedVisit = compareSources(
      [makeSuggestion("v1", { name: "Metformin", strengthValue: "750", strengthUnit: "mg" })],
      [makeSuggestion("d1", { name: "Metformin", strengthValue: "1000", strengthUnit: "mg" })],
    );
    expect(
      resolutionStillValid(baseResolution, {
        visitRevision: 1,
        documentVersion: "doc-v1",
        current: changedVisit,
      }),
    ).toBe(false);

    const removedMed = compareSources([], []);
    expect(
      resolutionStillValid(baseResolution, {
        visitRevision: 1,
        documentVersion: "doc-v1",
        current: removedMed,
      }),
    ).toBe(false);
  });

  it("checks the document side when chosen is document", () => {
    const docRes: Resolution = {
      ...baseResolution,
      chosen: "document",
      value: "1000 mg",
    };
    expect(
      resolutionStillValid(docRes, {
        visitRevision: 1,
        documentVersion: "doc-v1",
        current: baseComparison,
      }),
    ).toBe(true);
  });
});
