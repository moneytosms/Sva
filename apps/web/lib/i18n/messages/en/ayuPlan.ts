export const en = {
  "ayuPlan.title": "Your active care plan",
  "ayuPlan.empty": "No active instructions. Verified instructions appear here.",
  "ayuPlan.verified": "Verified on {date}",
  "ayuPlan.source": "From the consultation on {date}",
  "ayuPlan.unknown": "Consultation date not recorded",
  "ayuPlan.error": "Could not read your plan.",
} as const;

export type K = keyof typeof en;
