import { careLinks, subjects, telegramLinks, user, type Db } from "@sva/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { enqueue } from "../notify/outbox";

export const DIGEST_DEFAULT_TIME = "08:00";
const DEFAULT_TZ = "Asia/Kolkata";

interface LocalParts {
  date: string;
  minutes: number;
}

// Local date and minute-of-day for the recipient, so "08:00" means their morning.
function localParts(now: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// One row per recipient, subject and local date. The dedupe key keeps a second run in the
// same minute from sending a second message.
export async function runDigest(db: Db, now: Date): Promise<{ enqueued: number }> {
  return db.transaction(async (tx) => {
    const links = await tx
      .select({
        userId: telegramLinks.userId,
        digestTime: telegramLinks.digestTime,
        mutedUntil: telegramLinks.mutedUntil,
        timezone: user.timezone,
      })
      .from(telegramLinks)
      .innerJoin(user, eq(user.id, telegramLinks.userId))
      .where(and(isNull(telegramLinks.unlinkedAt), isNull(user.deletedAt)));

    let enqueued = 0;
    for (const l of links) {
      if (l.mutedUntil !== null && l.mutedUntil.getTime() > now.getTime()) continue;
      const local = localParts(now, l.timezone ?? DEFAULT_TZ);
      if (local.minutes < minutesOf(l.digestTime || DIGEST_DEFAULT_TIME)) continue;

      const people = await tx
        .select({ subjectId: careLinks.subjectId })
        .from(careLinks)
        .innerJoin(subjects, eq(subjects.id, careLinks.subjectId))
        .where(
          and(
            eq(careLinks.granteeUserId, l.userId),
            eq(careLinks.status, "active"),
            isNull(subjects.erasedAt),
            sql`${careLinks.scopes} @> ARRAY['view_summary']::text[]`,
          ),
        );

      for (const p of people) {
        const r = await enqueue(
          tx,
          {
            channel: "telegram",
            recipientUserId: l.userId,
            subjectId: p.subjectId,
            template: "daily_digest",
            params: { subjectId: p.subjectId, date: local.date },
            dedupeKey: `digest:${l.userId}:${p.subjectId}:${local.date}:telegram`,
          },
          now,
        );
        if (r.created) enqueued += 1;
      }
    }
    return { enqueued };
  });
}
