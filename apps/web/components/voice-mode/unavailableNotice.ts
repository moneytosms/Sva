import type { MessageKey } from "@/lib/i18n/messages";

/** The line a turn shows when Ayu cannot answer and nothing else on screen explains why. */
export const unavailableNotice = (reason: string): MessageKey =>
  reason === "credits" ? "voiceMode.credits" : "voiceMode.unavailable";
