export const en = {
  "guidesAsk.processing": "Answered from verified guides on the Sva server.",
  "guidesAsk.verified": "Last verified {date}",
  "guidesAsk.sources": "Sources",
  "guidesAsk.refusal": "I don't have that in my verified guides.",
  "guidesAsk.unavailable": "I couldn't check the guides right now. Try again in a moment.",
} as const;

export type K = keyof typeof en;
