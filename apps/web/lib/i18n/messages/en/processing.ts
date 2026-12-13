import type { EnMessageValue } from "../../types";

export const en = {
  "processing.heading": "Where processing happens",
  "processing.legend": "Choose where speech and suggestions are processed",
  "processing.option.device": "On this device only",
  "processing.option.server": "Use the Sva server for speech and suggestions",
  "processing.device.voiceSoon": "On-device voice is coming soon. Until then, voice and Ayu's answers need the Sva server.",
  "processing.device.heading": "Works on this device only",
  "processing.device.typed": "Typed questions",
  "processing.device.transcript": "Typing a transcript yourself",
  "processing.device.review": "Review and verify",
  "processing.device.reminders": "Reminders",
  "processing.device.emergency": "Emergency card",
  "processing.device.call": "Calling 112",
  "processing.server.heading": "Needs the Sva server",
  "processing.server.speech": "Speech recognition and playback from the server",
  "processing.server.suggestions": "Suggestions from a transcript",
  "processing.server.account": "Account",
  "processing.server.circle": "Care circle",
  "processing.server.telegram": "Telegram",
  "processing.saved": "Saved.",
  "processing.saveFailed": "Could not save. Try again.",
  "processing.status.deviceOnly": "On this device only. Speech and suggestions from the server are off.",
} satisfies Record<string, EnMessageValue>;

export type K = keyof typeof en;
