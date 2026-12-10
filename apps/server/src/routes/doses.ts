import { DoseScheduleItem, PostDoseEventsRequest, PutDoseScheduleRequest, ServerWeekday } from "@sva/contracts";
import { doseEvents, doseSchedules } from "@sva/db";
import { eq, inArray, sql } from "drizzle-orm";
import { Hono } from "hono";
import type { AppEnv } from "../app";
import { audit } from "../audit";
import { requireAuth } from "../auth/middleware";
import { assertCan } from "../authz/can";
import type { AppDeps } from "../deps";
import { AppError } from "../errors";
import { ISO_WEEKDAYS } from "../jobs/missedDose";
import { actorOf, idParam } from "./subjects";

// Owners only: dose schedules and reports are the owner's data, not something a caregiver
// can edit. The owner gate is the existing subject.update action.
const OWNER_ACTION = "subject.update";

type Weekday = (typeof ServerWeekday)["options"][number];
const toIso = (d: Weekday): number => ISO_WEEKDAYS.indexOf(d) + 1;
const fromIso = (n: number): Weekday => ISO_WEEKDAYS[n - 1]!;

export function doseRoutes(deps: AppDeps, secret: string): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  r.use("/subjects/:id/dose-schedule", requireAuth);
  r.use("/subjects/:id/dose-events", requireAuth);

  r.get("/subjects/:id/dose-schedule", async (c) => {
    const id = idParam(c.req.param("id"));
    const a = actorOf(c, secret);
    await assertCan(deps.db, a.user, OWNER_ACTION, id);
    const rows = await deps.db.select().from(doseSchedules).where(eq(doseSchedules.subjectId, id));
    return c.json({
      timezone: rows[0]?.timezone ?? "UTC",
      items: rows.map((s) =>
        DoseScheduleItem.parse({
          planKey: s.planKey,
          medicineLabel: s.medicineLabel,
          slotKey: s.slotKey,
          remindAtLocal: s.remindAtLocal.slice(0, 5),
          delayMinutes: s.delayMinutes,
          daysOfWeek: s.daysOfWeek ? s.daysOfWeek.map(fromIso) : null,
          muted: s.muted,
        }),
      ),
    });
  });

  r.put("/subjects/:id/dose-schedule", async (c) => {
    const id = idParam(c.req.param("id"));
    const p = PutDoseScheduleRequest.safeParse(await c.req.json().catch(() => null));
    if (!p.success) throw new AppError("INVALID_INPUT", "Some details were not valid.");
    const a = actorOf(c, secret);
    const { timezone, items } = p.data;
    await deps.db.transaction(async (tx) => {
      await assertCan(tx, a.user, OWNER_ACTION, id);
      for (const i of items) {
        const days = i.daysOfWeek ? i.daysOfWeek.map(toIso) : null;
        await tx
          .insert(doseSchedules)
          .values({
            subjectId: id,
            planKey: i.planKey,
            medicineLabel: i.medicineLabel,
            slotKey: i.slotKey,
            remindAtLocal: i.remindAtLocal,
            timezone,
            delayMinutes: i.delayMinutes,
            daysOfWeek: days,
            muted: i.muted,
          })
          .onConflictDoUpdate({
            target: [doseSchedules.subjectId, doseSchedules.planKey, doseSchedules.slotKey],
            set: {
              medicineLabel: i.medicineLabel,
              remindAtLocal: i.remindAtLocal,
              timezone,
              delayMinutes: i.delayMinutes,
              daysOfWeek: days,
              muted: i.muted,
              updatedAt: new Date(),
            },
          });
      }
      // Slots the owner removed are deleted, so a removed slot stops producing nudges.
      const keep = new Set(items.map((i) => `${i.planKey}\u0000${i.slotKey}`));
      const existing = await tx
        .select({ id: doseSchedules.id, planKey: doseSchedules.planKey, slotKey: doseSchedules.slotKey })
        .from(doseSchedules)
        .where(eq(doseSchedules.subjectId, id));
      const gone = existing.filter((e) => !keep.has(`${e.planKey}\u0000${e.slotKey}`)).map((e) => e.id);
      if (gone.length > 0) await tx.delete(doseSchedules).where(inArray(doseSchedules.id, gone));
      await audit(tx, {
        actorUserId: a.user.id,
        actorRole: a.user.role,
        requestId: a.requestId ?? null,
        ipHash: a.ipHash ?? null,
        action: "dose_schedule.update",
        outcome: "ok",
        subjectId: id,
        resourceType: "dose_schedule",
        meta: { count: items.length, removed: gone.length },
      });
    });
    return c.body(null, 204);
  });

  r.post("/subjects/:id/dose-events", async (c) => {
    const id = idParam(c.req.param("id"));
    const p = PostDoseEventsRequest.safeParse(await c.req.json().catch(() => null));
    if (!p.success) throw new AppError("INVALID_INPUT", "Some details were not valid.");
    const a = actorOf(c, secret);
    await deps.db.transaction(async (tx) => {
      await assertCan(tx, a.user, OWNER_ACTION, id);
      for (const e of p.data.events) {
        await tx
          .insert(doseEvents)
          .values({
            subjectId: id,
            occurrenceId: e.occurrenceId,
            planKey: e.planKey,
            slotKey: e.slotKey,
            localDate: e.localDate,
            status: e.status,
            reportedAt: new Date(e.reportedAt),
          })
          .onConflictDoUpdate({
            target: [doseEvents.subjectId, doseEvents.occurrenceId],
            set: { status: sql`excluded.status`, reportedAt: sql`excluded.reported_at` },
          });
      }
      await audit(tx, {
        actorUserId: a.user.id,
        actorRole: a.user.role,
        requestId: a.requestId ?? null,
        ipHash: a.ipHash ?? null,
        action: "dose_events.record",
        outcome: "ok",
        subjectId: id,
        resourceType: "dose_event",
        meta: { count: p.data.events.length },
      });
    });
    return c.body(null, 204);
  });

  return r;
}
