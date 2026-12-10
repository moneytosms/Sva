import { describe, expect, it } from "vitest";
import { canAdvanceCaptureStep, CONSENT_STEP } from "../components/consultation/RecordConsultation";

describe("consultation capture steps", () => {
  it("starts on the language and retention step without consent", () => {
    expect(canAdvanceCaptureStep(0, false)).toBe(true);
  });

  it("does not advance past the consent step until consent is recorded", () => {
    expect(CONSENT_STEP).toBe(1);
    expect(canAdvanceCaptureStep(CONSENT_STEP, false)).toBe(false);
    expect(canAdvanceCaptureStep(CONSENT_STEP, true)).toBe(true);
  });
});
