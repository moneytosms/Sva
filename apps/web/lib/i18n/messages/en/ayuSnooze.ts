export const en = {
  "ayuSnooze.title": "Snooze a reminder",
  "ayuSnooze.none": "No reminder is due right now.",
  "ayuSnooze.which": "Which reminder?",
  "ayuSnooze.time": "New reminder time {time}",
  "ayuSnooze.set": "Reminder set for {time}.",
  "ayuSnooze.off": "Saved. Notifications are off, so Sva will show it when open.",
  "ayuSnooze.unknown": "Saved. Could not check notifications. Open Sva to see the reminder.",
  "ayuSnooze.readError": "Could not read reminders.",
} as const;

export type K = keyof typeof en;
