export const en = {
  "ayuSelfReport.title": "Confirm your update",
  "ayuSelfReport.none": "No dose matches. Open Today to report.",
  "ayuSelfReport.which": "Which dose?",
  "ayuSelfReport.took": "You said: took",
  "ayuSelfReport.skipped": "You said: skipped",
  "ayuSelfReport.label": "Self-reported",
  "ayuSelfReport.already": "Already recorded: {status}.",
  "ayuSelfReport.readError": "Could not read doses.",
} as const;

export type K = keyof typeof en;
