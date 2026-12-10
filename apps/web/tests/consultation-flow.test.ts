import { describe, expect, it } from "vitest";
import { canAdvanceCaptureStep, CONSENT_STEP } from "../components/consultation/RecordConsultation";
import { canAdvanceReceiptStep, RECEIPT_VERIFY_STEP } from "../components/receipt/receiptSteps";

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

describe("receipt review steps", () => {
  const ready = { method: "read-aloud", attestedCount: 3, requiredCount: 3, blockers: [] as string[] };

  it("holds the verify step until a method is chosen, every field is checked and no blockers remain", () => {
    expect(RECEIPT_VERIFY_STEP).toBe(1);
    expect(canAdvanceReceiptStep(RECEIPT_VERIFY_STEP, { ...ready, method: "" })).toBe(false);
    expect(canAdvanceReceiptStep(RECEIPT_VERIFY_STEP, { ...ready, attestedCount: 2 })).toBe(false);
    expect(canAdvanceReceiptStep(RECEIPT_VERIFY_STEP, { ...ready, blockers: ["missing dose"] })).toBe(false);
    expect(canAdvanceReceiptStep(RECEIPT_VERIFY_STEP, ready)).toBe(true);
  });

  it("does not gate the proposal or confirm steps", () => {
    const blocked = { method: "", attestedCount: 0, requiredCount: 3, blockers: ["missing dose"] };
    expect(canAdvanceReceiptStep(0, blocked)).toBe(true);
    expect(canAdvanceReceiptStep(2, blocked)).toBe(true);
  });
});
