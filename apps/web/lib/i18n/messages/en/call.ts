export const en = {
  "call.calling": "Ayu is calling",
  "call.answer": "Answer",
  "call.decline": "Not now",
  "call.taken": "Taken",
  "call.snooze": "Remind me in 15 minutes",
  "call.notReported": "Not reported",
  "call.line": "It's {time}. Time for {medicine}.",
  "call.profile": "For {name}",
  "call.loading": "Checking this reminder.",
  "call.unavailable": "This reminder is unavailable for the current profile.",
  "call.error": "Could not save this. Please try again.",
  "call.back": "Back to Today",
  "call.noSnooze": "This reminder cannot be snoozed past midnight.",
} as const;
export type K = keyof typeof en;
