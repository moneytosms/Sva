import type { MedicationPlan } from "@/lib/db/plans";
import { addDays, localDateIn } from "./dates";
import { type DoseReport, type DoseSnooze, todaysOccurrences } from "./occurrences";

// One native reminder: a dose occurrence and the UTC instant it should fire.
export type ReminderEntry = { notificationId: number; occurrenceId: string; profileId: string; at: string };

// Offset of `timeZone` from UTC at an instant, in ms.
function offsetAt(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(ms));
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - Math.floor(ms / 1000) * 1000;
}

// The UTC instant at which the wall clock in `timeZone` reads `date` `hhmm`. In a spring-forward gap
// it lands after the gap (02:30 becomes 03:30); in a fall-back repeat it picks the first occurrence.
export function instantFor(date: string, hhmm: string, timeZone: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const guess = wall - offsetAt(wall, timeZone);
  const a = wall - offsetAt(guess, timeZone);
  if (a + offsetAt(a, timeZone) === wall) return new Date(a);
  // The wall time does not exist: use the offset in force after the gap.
  return new Date(Math.max(a, wall - offsetAt(a, timeZone)));
}

const fnv1a = (s: string) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h;
};

// Android notification ids are 32-bit ints: hash the occurrence id into 31 bits (never 0) and probe upward past ids already taken.
export function notificationIdFor(occurrenceId: string, taken: Set<number>): number {
  let id = (fnv1a(occurrenceId) & 0x7fffffff) || 1;
  while (taken.has(id)) id = id >= 0x7fffffff ? 1 : id + 1;
  return id;
}

export type ReminderWindowInput = {
  plans: MedicationPlan[];
  profileId: string;
  reports: DoseReport[];
  reminderPrefs: Record<string, string>;
  snoozes: DoseSnooze[];
  now: Date;
  timeZone: string;
  days?: number;
  maxEntries: number;
};

// Future reminders for one profile over the next `days` local days (default 7). Pure and deterministic:
// the same inputs always give the same entries and ids. Reported doses are left out and a snoozed
// dose fires at its snooze end. Dates are built with todaysOccurrences at local noon of each day.
export function reminderWindow({ plans, profileId, reports, reminderPrefs, snoozes, now, timeZone, days = 7, maxEntries }: ReminderWindowInput): ReminderEntry[] {
  const mine = plans.filter((p) => p.profileId === profileId);
  const done = new Set(reports.filter((r) => r.profileId === profileId).map((r) => r.id));
  const snoozedUntil = new Map(snoozes.map((s) => [s.id, Date.parse(s.until)]));
  const today = localDateIn(now, timeZone);
  const candidates: { occurrenceId: string; at: Date }[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    for (const o of todaysOccurrences(mine, [], reminderPrefs, instantFor(date, "12:00", timeZone), timeZone)) {
      if (done.has(o.id)) continue;
      const until = snoozedUntil.get(o.id);
      const at = until !== undefined && !Number.isNaN(until) ? new Date(until) : instantFor(date, o.reminderTime, timeZone);
      if (at.getTime() > now.getTime()) candidates.push({ occurrenceId: o.id, at });
    }
  }
  // Ids are assigned in sorted occurrence order so a collision resolves the same way every time.
  const taken = new Set<number>();
  const ids = new Map<string, number>();
  for (const c of [...candidates].sort((a, b) => (a.occurrenceId < b.occurrenceId ? -1 : a.occurrenceId > b.occurrenceId ? 1 : 0))) {
    const id = notificationIdFor(c.occurrenceId, taken);
    taken.add(id);
    ids.set(c.occurrenceId, id);
  }
  return candidates
    .sort((a, b) => a.at.getTime() - b.at.getTime() || (a.occurrenceId < b.occurrenceId ? -1 : 1))
    .slice(0, maxEntries)
    .map((c) => ({ notificationId: ids.get(c.occurrenceId)!, occurrenceId: c.occurrenceId, profileId, at: c.at.toISOString() }));
}
