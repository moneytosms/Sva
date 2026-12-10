// Suggestion chips and help examples for Ask Ayu (#127). Chips come only from the profile's own
// records and never name a medicine or a date. Every string is a question Ayu already supports:
// tests/ayu-suggestions.test.ts runs each one through classify() for en, ml and hi.
import { createT } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import { localDateIn } from "@/lib/plan/dates";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import { consultationsOf, type Records } from "./answer";

export type SuggestionChip = { id: string; text: string; intent: "QUERY_TODAY" | "QUERY_NEXT_APPOINTMENT" | "QUERY_CONSULTATION" };

const MAX_CHIPS = 4;

export function buildSuggestions({ records, locale, now, timeZone }: { records: Records; locale: LocaleCode; now: Date; timeZone: string }): SuggestionChip[] {
  const t = createT(locale);
  const today = todaysOccurrences(records.plans, records.reports, records.prefs, now, timeZone, records.snoozes);
  const evening = today.some((o) => o.mealTiming?.meal === "dinner" || o.reminderTime >= "17:00");
  const date = localDateIn(now, timeZone);
  const followUp = records.followUps.some((f) => (f.status === "reminder" || f.status === "confirmed_booking") && f.localDate >= date);
  const consult = consultationsOf(records, timeZone, locale).length > 0;

  const chips: SuggestionChip[] = [];
  if (evening) chips.push({ id: "evening", text: t("ayuHelp.q.evening"), intent: "QUERY_TODAY" });
  if (today.length) chips.push({ id: "today", text: t("ayuHelp.q.today"), intent: "QUERY_TODAY" });
  if (followUp) chips.push({ id: "followUp", text: t("ayuHelp.q.followUp"), intent: "QUERY_NEXT_APPOINTMENT" });
  if (consult) chips.push({ id: "consult", text: t("ayuHelp.q.consult"), intent: "QUERY_CONSULTATION" });
  if (chips.length) return chips.slice(0, MAX_CHIPS);
  // Nothing recorded yet: the two starter questions answer "nothing due" and "no follow-up" honestly.
  return [
    { id: "today", text: t("ayuHelp.q.today"), intent: "QUERY_TODAY" },
    { id: "followUp", text: t("ayuHelp.q.followUp"), intent: "QUERY_NEXT_APPOINTMENT" },
  ];
}

export function helpExamples(locale: LocaleCode): { category: string; questions: string[] }[] {
  const t = createT(locale);
  return [
    { category: t("ayuHelp.cat.today"), questions: [t("ayuHelp.q.today"), t("ayuHelp.q.evening"), t("ayuHelp.q.today2")] },
    { category: t("ayuHelp.cat.followUp"), questions: [t("ayuHelp.q.followUp"), t("ayuHelp.q.followUp2")] },
    { category: t("ayuHelp.cat.consult"), questions: [t("ayuHelp.q.consult"), t("ayuHelp.q.consult2")] },
  ];
}
