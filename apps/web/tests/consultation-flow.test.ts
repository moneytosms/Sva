import type { TranscriptRevision } from "@sva/contracts";
import { describe, expect, it } from "vitest";
import { canAdvanceCaptureStep, CONSENT_STEP } from "../components/consultation/RecordConsultation";
import { canAdvanceReceiptStep, RECEIPT_VERIFY_STEP, receiptStepDisabled } from "../components/receipt/receiptSteps";
import { editSegment, newSegment } from "../lib/consultation/segments";
import { buildFollowUp, emptyFuForm, followUpBlockers, FU_FIELDS } from "../lib/plan/followup";
import { buildMeasurement, EMPTY_MS, measurementBlockers, MS_FIELDS } from "../lib/plan/measurement";
import { evidenceFromSelection } from "../lib/plan/medication";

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

  it("gates follow-up steps with FU_FIELDS and followUpBlockers", () => {
    const doc = editSegment(newSegment("Return in two weeks at the clinic."), "Return in two weeks at the clinic.", "doctor");
    const transcript: TranscriptRevision = {
      consultationId: "00000000-0000-4000-8000-000000000001",
      profileId: "00000000-0000-4000-8000-000000000002",
      revision: 1,
      source: "manual",
      locale: "en-IN",
      segments: [doc],
    };
    const dateEv = evidenceFromSelection(doc.text, doc.text.indexOf("in two weeks"), doc.text.indexOf("in two weeks") + "in two weeks".length, doc.id, 1)!;
    const FU_ID = "0d9b3c55-1f6e-4a8b-9c2d-7e1f3a5b6c70";
    const valid = buildFollowUp(FU_ID, { ...emptyFuForm("2026-11-30"), amount: "2" }, { date: dateEv });
    expect(valid.success).toBe(true);
    if (!valid.success) return;

    const verification = { method: "clinician_confirmed" as const, verifiedAt: "2026-11-30T10:00:00Z", attestedFields: [...FU_FIELDS] };
    const noBlockers = followUpBlockers(transcript, valid.data, verification);
    expect(noBlockers).toEqual([]);

    // Step 0 requires a valid proposal; invalid time blocks advancing from step 0.
    const invalidTime = buildFollowUp(FU_ID, { ...emptyFuForm("2026-11-30"), amount: "2", time: "99:99" }, { date: dateEv });
    expect(invalidTime.success).toBe(false);
    expect(receiptStepDisabled(0, 2, { hasProposal: false, ready: false, busy: false, method: "", attestedCount: 0, requiredCount: FU_FIELDS.length, blockers: [] })).toBe(true);
    expect(receiptStepDisabled(0, 2, { hasProposal: true, ready: false, busy: false, method: "", attestedCount: 0, requiredCount: FU_FIELDS.length, blockers: [] })).toBe(false);

    // Step 1 requires method, all FU_FIELDS attested, and zero blockers.
    expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: false, busy: false, method: "", attestedCount: FU_FIELDS.length, requiredCount: FU_FIELDS.length, blockers: noBlockers })).toBe(true);
    expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: false, busy: false, method: "clinician_confirmed", attestedCount: FU_FIELDS.length - 1, requiredCount: FU_FIELDS.length, blockers: noBlockers })).toBe(true);
    const missingDate = buildFollowUp("1d9b3c55-1f6e-4a8b-9c2d-7e1f3a5b6c71", emptyFuForm("2026-11-30"), {});
    expect(missingDate.success).toBe(true);
    if (missingDate.success) {
      const missingDateBlockers = followUpBlockers(transcript, missingDate.data, verification);
      expect(missingDateBlockers.length).toBeGreaterThan(0);
      expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: false, busy: false, method: "clinician_confirmed", attestedCount: FU_FIELDS.length, requiredCount: FU_FIELDS.length, blockers: missingDateBlockers })).toBe(true);
    }
    expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: true, busy: false, method: "clinician_confirmed", attestedCount: FU_FIELDS.length, requiredCount: FU_FIELDS.length, blockers: noBlockers })).toBe(false);

    // Step 2 requires ready and not busy.
    expect(receiptStepDisabled(2, 2, { hasProposal: true, ready: false, busy: false, method: "clinician_confirmed", attestedCount: FU_FIELDS.length, requiredCount: FU_FIELDS.length, blockers: noBlockers })).toBe(true);
    expect(receiptStepDisabled(2, 2, { hasProposal: true, ready: true, busy: true, method: "clinician_confirmed", attestedCount: FU_FIELDS.length, requiredCount: FU_FIELDS.length, blockers: noBlockers })).toBe(true);
    expect(receiptStepDisabled(2, 2, { hasProposal: true, ready: true, busy: false, method: "clinician_confirmed", attestedCount: FU_FIELDS.length, requiredCount: FU_FIELDS.length, blockers: noBlockers })).toBe(false);
  });

  it("gates measurement steps with MS_FIELDS and measurementBlockers", () => {
    const doc = editSegment(newSegment("Check blood glucose daily every morning."), "Check blood glucose daily every morning.", "doctor");
    const transcript: TranscriptRevision = {
      consultationId: "00000000-0000-4000-8000-000000000001",
      profileId: "00000000-0000-4000-8000-000000000002",
      revision: 1,
      source: "manual",
      locale: "en-IN",
      segments: [doc],
    };
    const metricEv = evidenceFromSelection(doc.text, doc.text.indexOf("blood glucose"), doc.text.indexOf("blood glucose") + "blood glucose".length, doc.id, 1)!;
    const freqEv = evidenceFromSelection(doc.text, doc.text.indexOf("daily"), doc.text.indexOf("daily") + "daily".length, doc.id, 1)!;
    const valid = buildMeasurement("3c8e1a2b-5d4f-4e6a-8b9c-0d1e2f3a4b5c", { ...EMPTY_MS, metric: "blood glucose", frequency: "daily" }, { metric: metricEv, frequency: freqEv });
    expect(valid.success).toBe(true);
    if (!valid.success) return;

    const verification = { method: "prescription_checked" as const, verifiedAt: "2026-11-30T10:00:00Z", attestedFields: [...MS_FIELDS] };
    const noBlockers = measurementBlockers(transcript, valid.data, verification);
    expect(noBlockers).toEqual([]);

    // Step 1 holds when method is missing, fields are incomplete, or blockers exist (e.g. weekly unsupported).
    expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: false, busy: false, method: "", attestedCount: MS_FIELDS.length, requiredCount: MS_FIELDS.length, blockers: noBlockers })).toBe(true);
    expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: false, busy: false, method: "prescription_checked", attestedCount: 2, requiredCount: MS_FIELDS.length, blockers: noBlockers })).toBe(true);

    const weekly = buildMeasurement("4c8e1a2b-5d4f-4e6a-8b9c-0d1e2f3a4b5d", { ...EMPTY_MS, metric: "blood glucose", frequency: "weekly" }, { metric: metricEv, frequency: freqEv });
    expect(weekly.success).toBe(true);
    if (weekly.success) {
      const weeklyBlockers = measurementBlockers(transcript, weekly.data, verification);
      expect(weeklyBlockers.length).toBeGreaterThan(0);
      expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: false, busy: false, method: "prescription_checked", attestedCount: MS_FIELDS.length, requiredCount: MS_FIELDS.length, blockers: weeklyBlockers })).toBe(true);
    }

    expect(receiptStepDisabled(1, 2, { hasProposal: true, ready: true, busy: false, method: "prescription_checked", attestedCount: MS_FIELDS.length, requiredCount: MS_FIELDS.length, blockers: noBlockers })).toBe(false);
    expect(receiptStepDisabled(2, 2, { hasProposal: true, ready: true, busy: false, method: "prescription_checked", attestedCount: MS_FIELDS.length, requiredCount: MS_FIELDS.length, blockers: noBlockers })).toBe(false);
  });
});
