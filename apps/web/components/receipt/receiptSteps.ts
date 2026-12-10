// Pure step rules for the receipt StepFlow, kept out of the components so they can be tested directly.

export const RECEIPT_VERIFY_STEP = 1;

export function canAdvanceReceiptStep(step: number, input: { method: string; attestedCount: number; requiredCount: number; blockers: readonly string[] }): boolean {
  if (step !== RECEIPT_VERIFY_STEP) return true;
  return input.method !== "" && input.attestedCount === input.requiredCount && input.blockers.length === 0;
}

export function receiptStepDisabled(
  step: number,
  confirmStep: number,
  input: {
    hasProposal: boolean;
    ready: boolean;
    busy: boolean;
    method: string;
    attestedCount: number;
    requiredCount: number;
    blockers: readonly string[];
  },
): boolean {
  if (step === confirmStep) return !input.ready || input.busy;
  if (step === RECEIPT_VERIFY_STEP) return !canAdvanceReceiptStep(step, input);
  return !input.hasProposal;
}
