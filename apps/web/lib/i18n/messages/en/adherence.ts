export const en = {
  "adherence.heading": "Last 14 days",
  "adherence.taken": "Reported taken",
  "adherence.skipped": "Reported skipped",
  "adherence.notReported": "Not reported",
  "adherence.notReportedYet": "Not reported yet",
  "adherence.cellLabel": "{date}: {state}",
  "adherence.planChanged": "Plan changed on {date}",
  "adherence.noPlan": "No medicines to show yet.",
} as const;

export type K = keyof typeof en;
