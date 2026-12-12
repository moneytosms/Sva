import { describe, expect, it } from "vitest";
import { detectSelfReport } from "../lib/ayu/tasks/selfReport";

describe("detectSelfReport dose", () => {
  it("reads a taken dose with its medicine and slot", () => {
    expect(detectSelfReport("I took my Metformin this morning")).toEqual({
      kind: "dose", medicine: "Metformin", slot: "morning", outcome: "taken",
    });
  });

  it("reads a skipped dose; a slot word after 'my' is not a medicine", () => {
    expect(detectSelfReport("I skipped my night tablet")).toEqual({
      kind: "dose", medicine: null, slot: "night", outcome: "skipped",
    });
  });

  it("reads a negated dose as skipped", () => {
    expect(detectSelfReport("I did not take my morning tablet")).toEqual({
      kind: "dose", medicine: null, slot: "morning", outcome: "skipped",
    });
  });

  it("reads a Malayalam taken dose with no medicine", () => {
    expect(detectSelfReport("മരുന്ന് കഴിച്ചു")).toEqual({
      kind: "dose", medicine: null, slot: null, outcome: "taken",
    });
  });

  it("never reads a question as a report", () => {
    expect(detectSelfReport("did I take my tablet?")).toBeNull();
    expect(detectSelfReport("Did I take my tablet")).toBeNull();
  });
});

describe("detectSelfReport reading", () => {
  it("keeps the value and the stated unit exactly", () => {
    expect(detectSelfReport("my sugar was 142 mg/dL")).toEqual({
      kind: "reading", metric: "blood_sugar", value: "142", unit: "mg/dL",
    });
  });

  it("keeps a blood pressure pair with no inferred unit", () => {
    expect(detectSelfReport("bp 130/85")).toEqual({
      kind: "reading", metric: "blood_pressure", value: "130/85", unit: null,
    });
  });

  it("does not infer a unit for a weight", () => {
    expect(detectSelfReport("my weight is 70")).toEqual({
      kind: "reading", metric: "weight", value: "70", unit: null,
    });
  });

  it("reads a temperature with its stated unit", () => {
    expect(detectSelfReport("temperature 98.6 F")).toEqual({
      kind: "reading", metric: "temperature", value: "98.6", unit: "F",
    });
  });

  it("picks the number nearest the cue", () => {
    expect(detectSelfReport("since 2 days my sugar was 142")).toMatchObject({ value: "142" });
  });

  it("returns null for a cue without a number", () => {
    expect(detectSelfReport("my sugar was fine")).toBeNull();
  });
});

describe("detectSelfReport symptom", () => {
  it("keeps the original wording", () => {
    expect(detectSelfReport("  I have a headache since yesterday  ")).toEqual({
      kind: "symptom", text: "I have a headache since yesterday",
    });
  });

  it("reads 'my head hurts'", () => {
    expect(detectSelfReport("my head hurts")).toEqual({ kind: "symptom", text: "my head hurts" });
  });

  it("rejects a negated symptom", () => {
    expect(detectSelfReport("I have no headache")).toBeNull();
  });
});

describe("detectSelfReport other", () => {
  it("returns null for a request that is not a report", () => {
    expect(detectSelfReport("what is due today")).toBeNull();
    expect(detectSelfReport("")).toBeNull();
  });
});
