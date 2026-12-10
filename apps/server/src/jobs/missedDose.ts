import { doseEvents, doseSchedules, pushSubscriptions, subjects, telegramLinks, type Db } from "@sva/db";
import { and, eq, isNull } from "drizzle-orm";
import { createHash } from "node:crypto";
import type { DbTx } from "../dbtx";
import { enqueue } from "../notify/outbox";
import { registerVarsLoader } from "../notify/templates";
import { activeLinksWithScope } from "../services/care";

// Index + 1 is the ISO weekday number the database stores (Mon = 1 ... Sun = 7).
export const ISO_WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

interface LocalParts {
  date: string;
  isoWeekday: number;
  minutes: number;
}

// Local date, weekday and minute-of-day for an instant in the schedule's own timezone, so a
// reminder set for 20:00 means 20:00 where the person takes the dose, not on the server.
function localParts(now: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = get("weekday").slice(0, 3).toLowerCase();
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    isoWeekday: ISO_WEEKDAYS.indexOf(weekday as (typeof ISO_WEEKDAYS)[number]) + 1,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

// The remind time is stored as "HH:MM:SS" by Postgres and "HH:MM" by callers.
const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// Outbox dedupe keys must be built from ids only, and the client's occurrence id is not
// known to the server scan. So the scan derives a stable id from the schedule and date:
// the same dose on the same day always gets the same key, which is what stops duplicates.
function occurrenceOf(planKey: string, slotKey: string, localDate: string): string {
  return createHash("sha256").update(`${planKey}\u0000${slotKey}\u0000${localDate}`).digest("hex").slice(0, 32);
}

async function channelsOf(tx: DbTx, userId: string): Promise<("push" | "telegram")[]> {
  const out: ("push" | "telegram")[] = [];
  const push = await tx
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), isNull(pushSubscriptions.revokedAt)))
    .limit(1);
  if (push.length > 0) out.push("push");
  const tg = await tx
    .select({ userId: telegramLinks.userId })
    .from(telegramLinks)
    .where(and(eq(telegramLinks.userId, userId), isNull(telegramLinks.unlinkedAt)))
    .limit(1);
  if (tg.length > 0) out.push("telegram");
  return out;
}

// Enqueues "not reported" nudges for caregivers whose dose slot has passed its delay window
// without a taken or skipped report. Returns how many outbox rows were created this run.
export async function runMissedDoseScan(db: Db, now: Date): Promise<{ enqueued: number }> {
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ schedule: doseSchedules, displayName: subjects.displayName })
      .from(doseSchedules)
      .innerJoin(subjects, eq(subjects.id, doseSchedules.subjectId))
      .where(and(eq(doseSchedules.muted, false), isNull(subjects.erasedAt)));

    let enqueued = 0;
    for (const { schedule: s } of due) {
      const local = localParts(now, s.timezone);
      if (s.daysOfWeek && !s.daysOfWeek.includes(local.isoWeekday)) continue;
      const elapsed = local.minutes - minutesOf(s.remindAtLocal);
      if (elapsed < s.delayMinutes) continue;

      const reported = await tx
        .select({ id: doseEvents.id })
        .from(doseEvents)
        .where(
          and(
            eq(doseEvents.subjectId, s.subjectId),
            eq(doseEvents.planKey, s.planKey),
            eq(doseEvents.slotKey, s.slotKey),
            eq(doseEvents.localDate, local.date),
          ),
        )
        .limit(1);
      if (reported.length > 0) continue;

      const occurrence = occurrenceOf(s.planKey, s.slotKey, local.date);
      const recipients = await activeLinksWithScope(tx, s.subjectId, "receive_missed_dose");
      for (const r of recipients) {
        for (const channel of await channelsOf(tx, r.userId)) {
          const res = await enqueue(
            tx,
            {
              channel,
              recipientUserId: r.userId,
              subjectId: s.subjectId,
              template: "missed_dose",
              params: { subjectId: s.subjectId, slotId: s.slotKey, date: local.date },
              dedupeKey: `missed:${s.subjectId}:${occurrence}:${r.userId}:${channel}`,
            },
            now,
          );
          if (res.created) enqueued += 1;
        }
      }
    }
    return { enqueued };
  });
}

// The outbox row holds only ids and a date. The display name and reminder time are read
// here at send time, and the medicine label is never loaded.
export function registerMissedDoseVars(): () => void {
  return registerVarsLoader("missed_dose", async (db, msg) => {
    const subjectId = msg.subjectId;
    if (!subjectId) throw new Error("missed_dose needs a subject");
    const [subject] = await db.select({ displayName: subjects.displayName }).from(subjects).where(eq(subjects.id, subjectId)).limit(1);
    if (!subject) throw new Error("missed_dose subject not found");
    const slotKey = String(msg.params.slotId ?? "");
    const [schedule] = await db
      .select({ remindAtLocal: doseSchedules.remindAtLocal })
      .from(doseSchedules)
      .where(and(eq(doseSchedules.subjectId, subjectId), eq(doseSchedules.slotKey, slotKey)))
      .orderBy(doseSchedules.planKey)
      .limit(1);
    return { name: subject.displayName, time: schedule ? schedule.remindAtLocal.slice(0, 5) : "" };
  });
}
