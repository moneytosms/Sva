import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Listener = (p: unknown) => void;
const plugin = vi.hoisted(() => {
  const calls: string[] = [];
  const state = { pending: [] as { id: number }[], exact: "granted", display: "granted", warning: undefined as { code: string; message: string } | undefined, listener: null as null | ((p: unknown) => void), listeners: {} as Record<string, Listener> };
  const api = {
    getPending: vi.fn(async () => ({ notifications: state.pending })),
    cancel: vi.fn(async () => void calls.push("cancel")),
    registerActionTypes: vi.fn(async () => void calls.push("register")),
    checkPermissions: vi.fn(async () => ({ display: state.display })),
    requestPermissions: vi.fn(async () => ({ display: state.display })),
    checkExactNotificationSetting: vi.fn(async () => ({ exact_alarm: state.exact })),
    changeExactNotificationSetting: vi.fn(async () => ({ exact_alarm: state.exact })),
    schedule: vi.fn(async (o: { notifications: { id: number }[] }) => {
      calls.push("schedule");
      state.pending = o.notifications.map((n) => ({ id: n.id }));
      return { notifications: state.pending, warning: state.warning };
    }),
    addListener: vi.fn(async (name: string, cb: Listener) => {
      state.listeners[name] = cb;
      state.listener = cb;
      return { remove: vi.fn(async () => undefined) };
    }),
  };
  return { api, state, calls };
});
vi.mock("@capacitor/local-notifications", () => ({ LocalNotifications: plugin.api }));

import { DoseRepository } from "../lib/db/doses";
import { openDb } from "../lib/db/idb";
import type { MedicationPlan } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { MESSAGES } from "../lib/i18n/all";
import { createNativeScheduler } from "../lib/platform/reminders.native";
import type { DoseAction, ReminderCopy } from "../lib/platform/reminders";
import { type ReminderEntry } from "../lib/plan/reminderSchedule";
import { onIncomingCall } from "../lib/plan/testReminder";
import { todaysOccurrences } from "../lib/plan/occurrences";
import { SessionManager, StaleSessionError } from "../lib/session/session";
import { confirmDoseAction, resolveDoseAction } from "../components/native/DoseActionSheet";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const copy: ReminderCopy = { title: "Sva reminder", body: "A dose reminder is due. Open Sva to check it.", takenLabel: "Taken", snoozeLabel: "Snooze" };
const entries: ReminderEntry[] = [
  { notificationId: 11, occurrenceId: "p:2026-12-01:08:00", profileId: "prof", at: "2026-12-01T02:30:00.000Z" },
  { notificationId: 12, occurrenceId: "p:2026-12-01:20:00", profileId: "prof", at: "2026-12-01T14:30:00.000Z" },
];

beforeEach(() => {
  plugin.calls.length = 0;
  Object.assign(plugin.state, { pending: [], exact: "granted", display: "granted", warning: undefined, listener: null, listeners: {} });
  vi.clearAllMocks();
});

describe("native reminder scheduler (plugin mocked)", () => {
  it("cancels the pending window, then schedules every entry as a generic exact notification", async () => {
    plugin.state.pending = [{ id: 99 }];
    const r = await createNativeScheduler().sync(entries, copy);
    expect(plugin.calls.filter((c) => c !== "register")).toEqual(["cancel", "schedule"]);
    expect(plugin.api.cancel).toHaveBeenCalledWith({ notifications: [{ id: 99 }] });
    expect(r).toEqual({ mode: "exact", scheduled: 2 });
    const [{ notifications }] = plugin.api.schedule.mock.calls[0] as unknown as [{ notifications: Record<string, unknown>[] }];
    expect(notifications[0]).toMatchObject({
      id: 11,
      title: copy.title,
      body: copy.body,
      actionTypeId: "DOSE_DUE",
      smallIcon: "ic_stat_sva",
      isExactNotification: true,
      extra: { occurrenceId: "p:2026-12-01:08:00", profileId: "prof" },
    });
    expect(notifications[0].schedule).toEqual({ at: new Date(entries[0].at), allowWhileIdle: true });
    expect(plugin.api.registerActionTypes).toHaveBeenCalledWith({ types: [{ id: "DOSE_DUE", actions: [expect.objectContaining({ id: "taken", title: "Taken" }), expect.objectContaining({ id: "snooze", title: "Snooze" })] }] });
  });

  it("leaves no duplicates and keeps ids stable across two syncs", async () => {
    const s = createNativeScheduler();
    await s.sync(entries, copy);
    await s.sync(entries, copy);
    const ids = (n: number) => (plugin.api.schedule.mock.calls[n] as unknown as [{ notifications: { id: number }[] }])[0].notifications.map((x) => x.id);
    expect(ids(0)).toEqual(ids(1));
    expect(plugin.api.cancel).toHaveBeenLastCalledWith({ notifications: [{ id: 11 }, { id: 12 }] });
    expect(plugin.state.pending).toHaveLength(2);
  });

  it("an empty window cancels everything and schedules nothing", async () => {
    plugin.state.pending = [{ id: 1 }];
    expect(await createNativeScheduler().sync([], copy)).toEqual({ mode: "none", scheduled: 0 });
    expect(plugin.api.cancel).toHaveBeenCalled();
    expect(plugin.api.schedule).not.toHaveBeenCalled();
  });

  it("exact alarm denied: schedules inexact (no settings prompt) and says so", async () => {
    plugin.state.exact = "denied";
    const r = await createNativeScheduler().sync(entries, copy);
    expect(r).toEqual({ mode: "inexact", scheduled: 2, warning: "exact_alarm_denied" });
    const [{ notifications }] = plugin.api.schedule.mock.calls[0] as unknown as [{ notifications: { isExactNotification: boolean }[] }];
    expect(notifications.every((n) => n.isExactNotification === false)).toBe(true);
  });

  it("notifications denied: cancels, schedules nothing, reports it", async () => {
    plugin.state.display = "denied";
    expect(await createNativeScheduler().sync(entries, copy)).toEqual({ mode: "none", scheduled: 0, warning: "notifications_denied" });
    expect(plugin.api.schedule).not.toHaveBeenCalled();
  });

  it("a plugin warning downgrades the mode to inexact", async () => {
    plugin.state.warning = { code: "OS-PLUG-LNOT-0001", message: "x" };
    expect((await createNativeScheduler().sync(entries, copy)).mode).toBe("inexact");
  });

  it("opens the call on a notification tap or foreground arrival", async () => {
    const received = vi.fn();
    const offCall = onIncomingCall(received);
    vi.stubGlobal("document", { visibilityState: "visible" });
    try {
      const off = createNativeScheduler().onAction(() => undefined);
      await vi.waitFor(() => expect(Object.keys(plugin.state.listeners)).toHaveLength(2));
      const extra = { occurrenceId: "plan:today:08:00", profileId: "profile" };
      plugin.state.listeners.localNotificationReceived({ extra });
      plugin.state.listeners.localNotificationActionPerformed({ actionId: "tap", notification: { extra } });
      expect(received).toHaveBeenCalledTimes(2);
      expect(received).toHaveBeenCalledWith(extra.occurrenceId);
      plugin.state.listeners.localNotificationReceived({ extra: { occurrenceId: "", profileId: "profile" } });
      plugin.state.listeners.localNotificationActionPerformed({ actionId: "tap", notification: {} });
      plugin.state.listeners.localNotificationActionPerformed({ actionId: "tap" });
      expect(received).toHaveBeenCalledTimes(2);
      off();
    } finally { offCall(); vi.unstubAllGlobals(); }
  });

  it("onAction passes valid payloads and ignores malformed ones", () => {
    const got: DoseAction[] = [];
    createNativeScheduler().onAction((a) => got.push(a));
    return vi.waitFor(() => expect(plugin.state.listener).not.toBeNull()).then(() => {
      const fire = plugin.state.listener!;
      const n = (extra: unknown) => ({ notification: { extra } });
      fire({ actionId: "taken", ...n({ occurrenceId: "o1", profileId: "p1" }) });
      fire({ actionId: "snooze", ...n({ occurrenceId: "o2", profileId: "p1", junk: 1 }) });
      fire({ actionId: "tap", ...n({ occurrenceId: "o1", profileId: "p1" }) });
      fire({ actionId: "taken", ...n({ occurrenceId: "", profileId: "p1" }) });
      fire({ actionId: "taken", ...n({ occurrenceId: 5, profileId: "p1" }) });
      fire({ actionId: "taken", ...n(undefined) });
      fire({ actionId: "taken" });
      fire("nonsense");
      expect(got).toEqual([
        { action: "taken", occurrenceId: "o1", profileId: "p1" },
        { action: "snooze", occurrenceId: "o2", profileId: "p1" },
      ]);
    });
  });
});

describe("reminder text safety", () => {
  const FORBIDDEN = /missed|overdue|late|high|low|normal|dose of|mg|tablet|take your|skip/i;
  for (const loc of ["en", "ml", "hi"] as const) {
    it(`lock-screen strings are generic in ${loc}`, () => {
      for (const k of ["reminders.notify.title", "reminders.notify.body", "reminders.notify.taken", "reminders.notify.snooze"] as const) {
        const v = MESSAGES[loc][k];
        const text = typeof v === "string" ? v : "text" in v ? v.text : v.other;
        expect(text, k).not.toMatch(/\d|[{}]/); // no times, strengths or placeholders for names
        expect(text, k).not.toMatch(FORBIDDEN);
        expect(text.trim().length).toBeGreaterThan(0);
      }
    });
  }
});

// Notification actions only open a sheet; every write needs the confirm press and goes through session.commit.
describe("dose action safety (fake IndexedDB)", () => {
  const [A, B] = TWO_PROFILES.map((p) => p.id);
  const TZ = "Asia/Kolkata";
  const NOW = new Date("2026-11-30T04:30:00Z"); // 10:00 in Kolkata, breakfast reminder 09:30 is due
  const PLAN: MedicationPlan = {
    id: "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10:v1",
    profileId: A,
    candidateId: "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10",
    candidateVersion: 1,
    consultationId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c99",
    transcriptRevision: 2,
    nameRaw: "metformin",
    strength: { value: 500, unit: "mg", raw: "500 mg" },
    dose: { value: 1, unit: "tablet", raw: "1 tablet" },
    frequency: "daily",
    weekday: null,
    mealTiming: { relation: "after", meal: "breakfast" },
    explicitTimes: null,
    startDate: null,
    endDate: null,
    status: "active",
    verification: { method: "prescription_checked", verifiedAt: "2026-11-30T04:00:00Z", attestedFields: [] },
    provenance: { transcriptRetained: true, quotes: [] },
    createdAt: "2026-01-01T00:00:00Z",
  };
  const occId = todaysOccurrences([PLAN], [], {}, NOW, TZ)[0].id;

  async function world() {
    const db = await openDb(new IDBFactory());
    const profiles = new ProfileRepository(db);
    await seedTwo(profiles);
    await profiles.setActive(A);
    await new Promise<void>((r) => {
      const t = db.transaction("medicationPlans", "readwrite");
      t.objectStore("medicationPlans").add(PLAN);
      t.oncomplete = () => r();
    });
    const doses = new DoseRepository(db);
    const plans = { listActive: async (id: string) => (id === A ? [PLAN] : []) };
    const m = new SessionManager(A);
    const stores = async () => ({ reports: await doses.reports(A), snoozes: await doses.snoozes(A), reportsB: await doses.reports(B) });
    return { profiles, doses, plans, m, stores };
  }
  const active = { id: A, timezone: TZ };
  const taken: DoseAction = { occurrenceId: occId, profileId: A, action: "taken" };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("resolving an action (what opening the sheet does) writes nothing", async () => {
    const w = await world();
    const before = await w.stores();
    const r = await resolveDoseAction(taken, { active, plans: w.plans, doses: w.doses, now: NOW });
    expect(r.kind).toBe("ready");
    expect(await w.stores()).toEqual(before);
    expect(before.reports).toEqual([]);
  });

  it("a reminder for another profile resolves to a message and writes nothing", async () => {
    const w = await world();
    const before = await w.stores();
    const r = await resolveDoseAction({ ...taken, profileId: B }, { active, plans: w.plans, doses: w.doses, now: NOW });
    expect(r).toEqual({ kind: "other_profile" });
    expect(await w.stores()).toEqual(before);
  });

  it("an occurrence missing from today's schedule is unavailable (payload is not trusted)", async () => {
    const w = await world();
    const r = await resolveDoseAction({ ...taken, occurrenceId: `${PLAN.id}:2026-11-29:after-breakfast` }, { active, plans: w.plans, doses: w.doses, now: NOW });
    expect(r.kind).toBe("unavailable");
  });

  it("Taken records one self-reported report through commit, and a repeat cannot report twice", async () => {
    const w = await world();
    const r = await resolveDoseAction(taken, { active, plans: w.plans, doses: w.doses, now: NOW });
    if (r.kind !== "ready") throw new Error("expected ready");
    const commit = vi.spyOn(w.m, "commit");
    expect(await confirmDoseAction(w.m, w.m.current(), w.doses, taken, r.occ, r.previewedAt)).toEqual({ kind: "taken", created: true });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(await w.doses.reports(A)).toEqual([{ id: occId, profileId: A, status: "taken" }]);
    expect(await confirmDoseAction(w.m, w.m.current(), w.doses, taken, r.occ, r.previewedAt)).toEqual({ kind: "taken", created: false });
    expect(await w.doses.reports(A)).toHaveLength(1);
    expect((await resolveDoseAction(taken, { active, plans: w.plans, doses: w.doses, now: NOW })).kind).toBe("unavailable");
  });

  it("a confirm that settles after a profile switch is dropped and writes nothing for the new profile", async () => {
    const w = await world();
    const r = await resolveDoseAction(taken, { active, plans: w.plans, doses: w.doses, now: NOW });
    if (r.kind !== "ready") throw new Error("expected ready");
    const s = w.m.current();
    await w.profiles.setActive(B);
    w.m.switchTo(B);
    await expect(confirmDoseAction(w.m, s, w.doses, taken, r.occ, r.previewedAt)).rejects.toBeInstanceOf(StaleSessionError);
    expect(await w.stores()).toEqual({ reports: [], snoozes: [], reportsB: [] });
  });

  it("Snooze writes a 15 minute snooze only on confirm", async () => {
    const w = await world();
    const act: DoseAction = { ...taken, action: "snooze" };
    const r = await resolveDoseAction(act, { active, plans: w.plans, doses: w.doses, now: NOW });
    if (r.kind !== "ready") throw new Error("expected ready");
    expect(r.canSnooze).toBe(true);
    expect(await w.doses.snoozes(A)).toEqual([]);
    const done = await confirmDoseAction(w.m, w.m.current(), w.doses, act, r.occ, r.previewedAt);
    expect(done).toEqual({ kind: "snooze", until: new Date(NOW.getTime() + 15 * 60_000).toISOString() });
    expect(await w.doses.snoozes(A)).toEqual([{ id: occId, until: done.kind === "snooze" ? done.until : "" }]);
    expect(await w.doses.reports(A)).toEqual([]);
  });
});
