import { auditLog, doseEvents, doseSchedules, newId, user } from "@sva/db";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthUser } from "../src/auth/middleware";
import { acceptInvite, createInvite } from "../src/services/care";
import { BASE_URL, SECRET, createTestCtx, signInTestUser, type TestCtx } from "./helpers/auth";

const MED = "Synthmedol";
const code = async (r: { json(): Promise<unknown> }) => ((await r.json()) as { error: { code: string } }).error.code;

const schedule = (muted: boolean) => ({
  timezone: "Asia/Kolkata",
  items: [{ planKey: "p1", medicineLabel: MED, slotKey: "evening", remindAtLocal: "20:00", delayMinutes: 60, daysOfWeek: null, muted }],
});
const events = (status: "taken" | "skipped") => ({
  events: [{ occurrenceId: "occ-1", planKey: "p1", slotKey: "evening", localDate: "2030-01-01", status, reportedAt: "2030-01-01T15:20:00Z" }],
});

describe.skipIf(!BASE_URL)("dose routes", () => {
  let t: TestCtx;
  const tok: Record<string, string> = {};
  const uid: Record<string, string> = {};
  let subject = "";

  const call = (method: string, path: string, who?: string, body?: unknown) =>
    t.app.request(`/api/v1${path}`, {
      method,
      headers: {
        ...(who ? { authorization: `Bearer ${tok[who]}` } : {}),
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  const asUser = (who: string): AuthUser => ({ id: uid[who]!, email: `${who}-dose@example.test`, name: null, role: "user", locale: null, timezone: null });
  const auditsOf = (action: string) => t.db.select().from(auditLog).where(and(eq(auditLog.action, action), eq(auditLog.subjectId, subject)));

  beforeAll(async () => {
    t = await createTestCtx();
    for (const who of ["owner", "cg", "stranger"]) {
      const email = `${who}-dose@example.test`;
      tok[who] = await signInTestUser(t, email);
      const [u] = await t.db.select().from(user).where(eq(user.email, email));
      uid[who] = u!.id;
    }
    subject = newId();
    expect((await call("PUT", `/subjects/${subject}`, "owner", { displayName: "Amma", synthetic: true })).status).toBe(200);
    const inv = await t.db.transaction((tx) => createInvite(tx, { user: asUser("owner") }, SECRET, { subjectId: subject, scopes: ["receive_missed_dose"] }));
    await acceptInvite(t.db, { user: asUser("cg") }, SECRET, inv.token);
  });
  afterAll(() => t?.close());

  describe("PUT /subjects/:id/dose-schedule", () => {
    it("owner saves the schedule with no-store and an audit row that names no medicine", async () => {
      const r = await call("PUT", `/subjects/${subject}/dose-schedule`, "owner", schedule(true));
      expect(r.status).toBe(204);
      expect(r.headers.get("cache-control")).toContain("no-store");
      const rows = await t.db.select().from(doseSchedules).where(eq(doseSchedules.subjectId, subject));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ planKey: "p1", slotKey: "evening", muted: true, delayMinutes: 60 });
      const a = await auditsOf("dose_schedule.update");
      expect(a).toHaveLength(1);
      expect(JSON.stringify(a[0])).not.toContain(MED);
    });

    it("GET returns the saved mute state to the owner", async () => {
      const r = await call("GET", `/subjects/${subject}/dose-schedule`, "owner");
      expect(r.status).toBe(200);
      expect(r.headers.get("cache-control")).toContain("no-store");
      const body = (await r.json()) as { timezone: string; items: { planKey: string; muted: boolean }[] };
      expect(body.timezone).toBe("Asia/Kolkata");
      expect(body.items).toEqual([expect.objectContaining({ planKey: "p1", muted: true })]);
    });

    it("caregivers, strangers and signed-out callers cannot change the schedule", async () => {
      for (const who of ["cg", "stranger"]) {
        const r = await call("PUT", `/subjects/${subject}/dose-schedule`, who, schedule(false));
        expect([who, r.status, await code(r)]).toEqual([who, 403, "FORBIDDEN"]);
      }
      expect((await call("PUT", `/subjects/${subject}/dose-schedule`, undefined, schedule(false))).status).toBe(401);
      const [row] = await t.db.select().from(doseSchedules).where(eq(doseSchedules.subjectId, subject));
      expect(row!.muted).toBe(true);
    });

    it("rejects an out-of-range delay", async () => {
      const bad = { ...schedule(false), items: [{ ...schedule(false).items[0], delayMinutes: 5 }] };
      const r = await call("PUT", `/subjects/${subject}/dose-schedule`, "owner", bad);
      expect([r.status, await code(r)]).toEqual([400, "INVALID_INPUT"]);
    });

    it("removes slots that are no longer sent", async () => {
      expect((await call("PUT", `/subjects/${subject}/dose-schedule`, "owner", { timezone: "Asia/Kolkata", items: [] })).status).toBe(204);
      expect(await t.db.select().from(doseSchedules).where(eq(doseSchedules.subjectId, subject))).toHaveLength(0);
      expect((await call("PUT", `/subjects/${subject}/dose-schedule`, "owner", schedule(false))).status).toBe(204);
    });
  });

  describe("POST /subjects/:id/dose-events", () => {
    it("owner records an event with no-store and an audit row", async () => {
      const r = await call("POST", `/subjects/${subject}/dose-events`, "owner", events("taken"));
      expect(r.status).toBe(204);
      expect(r.headers.get("cache-control")).toContain("no-store");
      const rows = await t.db.select().from(doseEvents).where(eq(doseEvents.subjectId, subject));
      expect(rows).toHaveLength(1);
      expect(rows[0]!.status).toBe("taken");
      expect(await auditsOf("dose_events.record")).toHaveLength(1);
    });

    it("a second report for the same occurrence replaces the status", async () => {
      expect((await call("POST", `/subjects/${subject}/dose-events`, "owner", events("skipped"))).status).toBe(204);
      const rows = await t.db.select().from(doseEvents).where(eq(doseEvents.subjectId, subject));
      expect(rows.map((x) => x.status)).toEqual(["skipped"]);
    });

    it("caregivers, strangers and signed-out callers cannot record events", async () => {
      for (const who of ["cg", "stranger"]) {
        const r = await call("POST", `/subjects/${subject}/dose-events`, who, events("taken"));
        expect([who, r.status, await code(r)]).toEqual([who, 403, "FORBIDDEN"]);
      }
      expect((await call("POST", `/subjects/${subject}/dose-events`, undefined, events("taken"))).status).toBe(401);
    });

    it("rejects an unknown status", async () => {
      const bad = { events: [{ ...events("taken").events[0], status: "missed" }] };
      const r = await call("POST", `/subjects/${subject}/dose-events`, "owner", bad);
      expect([r.status, await code(r)]).toEqual([400, "INVALID_INPUT"]);
    });
  });
});
