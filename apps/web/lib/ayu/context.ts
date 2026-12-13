// Short-lived Ayu conversation state: the last referenced day, topic and item,
// so "what about tomorrow?" can be resolved. Pure: `now` is always passed in,
// nothing is stored. It dies with the session, on TTL, or on a profile switch.
import { addDays } from "@/lib/plan/dates";
import { normalize } from "@/lib/plan/urgent";

export { addDays };

export const CONTEXT_TTL_MS = 5 * 60_000;

export type AyuTopic = "today" | "followup" | "consultation";

export type AyuContext = {
  sessionId: string;
  profileId: string;
  topic: AyuTopic | null;
  date: string | null;
  itemId: string | null;
  at: number;
};

export function startContext(sessionId: string, profileId: string, now: number): AyuContext {
  return { sessionId, profileId, topic: null, date: null, itemId: null, at: now };
}

export function remember(ctx: AyuContext, patch: Partial<Pick<AyuContext, "topic" | "date" | "itemId">>, now: number): AyuContext {
  return { ...ctx, ...patch, at: now };
}

// Null when the context is absent, belongs to another session or profile, or has expired.
export function liveContext(ctx: AyuContext | null, s: { sessionId: string; profileId: string | null }, now: number): AyuContext | null {
  if (!ctx || ctx.sessionId !== s.sessionId || ctx.profileId !== s.profileId) return null;
  if (now - ctx.at >= CONTEXT_TTL_MS) return null;
  return ctx;
}

export type DayFollowUp = { offsetDays: -1 | 1 };

// Only a bare "tomorrow"/"yesterday" (optionally after "what about" or "and")
// counts. Hindi "kal" is both yesterday and tomorrow, so it is left unresolved.
const TOMORROW = /^(?:(?:what about|and) )?(tomorrow|naale|നാളെ|നാളെയോ)$/;
const YESTERDAY = /^(?:(?:what about|and) )?(yesterday|innale|ഇന്നലെ)$/;

export function dayFollowUp(text: string): DayFollowUp | null {
  const t = normalize(text).replace(/[?!.]/g, "").replace(/\s+/g, " ").trim();
  if (TOMORROW.test(t)) return { offsetDays: 1 };
  if (YESTERDAY.test(t)) return { offsetDays: -1 };
  return null;
}
