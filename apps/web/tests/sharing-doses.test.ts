import { CARE_SCOPES, PutDoseScheduleRequest } from "@sva/contracts";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearToken, setToken } from "../lib/account/token";
import { DoseRepository } from "../lib/db/doses";
import { openDb } from "../lib/db/idb";
import { ObservationRepository } from "../lib/db/observations";
import type { MedicationPlan } from "../lib/db/plans";
import { PlanRepository } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { SharingRepository } from "../lib/db/sharing";
import { dosesNudge } from "../lib/i18n/messages/dosesNudge";
import { SessionManager } from "../lib/session/session";
import { buildDoseSchedule, clearDoseSyncState, setDoseMute, syncDoses } from "../lib/sharing/doses";
import type { SyncContext } from "../lib/sharing/publish";
import { seedTwo } from "./helpers/twoProfiles";

const LINK_ID = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c02";
const GRANTEE = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c03";
const OWNER = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c0a";
const CAND = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c04";
const OTHER = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c05";

let idb: IDBFactory;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  clearDoseSyncState();
  idb = new IDBFactory();
  vi.stubGlobal("indexedDB", idb);
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  await clearToken();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const seed = async () => {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [meera, arjun] = await seedTwo(profiles);
  await profiles.setActive(meera.id);
  const repos = {
    plans: new PlanRepository(db),
    doses: new DoseRepository(db),
    observations: new ObservationRepository(db),
    sharing: new SharingRepository(db),
  };
  const manager = new SessionManager(meera.id);
  const ctx = (signedIn = true, userId = OWNER): SyncContext => ({ manager, session: manager.current(), profile: meera, repos, signedIn, userId });
  return { manager, meera, arjun, ctx };
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const link = (subjectId: string) => ({
  id: LINK_ID,
  subjectId,
  subjectDisplayName: "Meera",
  granteeUserId: GRANTEE,
  granteeName: null,
  scopes: [CARE_SCOPES[0]],
  status: "active",
  createdAt: "2026-12-01T00:00:00Z",
  revokedAt: null,
});

const methodOf = (init: unknown) => (init as RequestInit | undefined)?.method ?? "GET";
const sentPuts = () => fetchMock.mock.calls.filter(([, init]) => methodOf(init) === "PUT");
const sentPosts = () => fetchMock.mock.calls.filter(([, init]) => methodOf(init) === "POST");
const sentScheduleGets = () => fetchMock.mock.calls.filter(([url, init]) => methodOf(init) === "GET" && String(url).endsWith("/dose-schedule"));

const NOW = new Date("2026-12-10T06:00:00Z");

const seedWithDose = async () => {
  const s = await seed();
  const plan = fakePlan({ explicitTimes: ["08:00"] });
  const c = s.ctx();
  c.repos.plans.listActive = async () => [plan];
  c.repos.doses.reports = async () => [{ id: `${plan.id}:2026-12-10:08:00`, profileId: s.meera.id, status: "taken" }];
  return s;
};

// Answers the links GET with an active link, the schedule GET with `schedule`, and PUT/POST with 204.
const route = (subjectId: string, schedule: unknown = { timezone: "Asia/Kolkata", items: [] }) => {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (init?.method === "PUT" || init?.method === "POST") return new Response(null, { status: 204 });
    if (String(url).endsWith("/links")) return json({ links: [link(subjectId)] });
    if (String(url).endsWith("/dose-schedule")) return json(schedule);
    return json({}, 404);
  });
};

const fakePlan = (over: Record<string, unknown> = {}) =>
  ({ id: "p1:v1", candidateId: CAND, nameRaw: "Metformin", explicitTimes: null, mealTiming: null, ...over }) as unknown as MedicationPlan;

const TZ = "Asia/Kolkata";

describe("buildDoseSchedule", () => {
  it("uses explicit times, saved reminder times, then the meal default", () => {
    const schedule = buildDoseSchedule({
      plans: [
        fakePlan({ explicitTimes: ["08:15", "20:00"] }),
        fakePlan({ id: "p2:v1", candidateId: OTHER, nameRaw: "Iron", mealTiming: { relation: "after", meal: "breakfast" } }),
        fakePlan({ id: "p3:v1", candidateId: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c06", nameRaw: "Vitamin", mealTiming: { relation: "with", meal: "dinner" } }),
      ],
      reminderPrefs: { "p2:v1:after-breakfast": "07:45" },
      muted: {},
      timezone: TZ,
    });
    expect(schedule.items.map((i) => [i.slotKey, i.remindAtLocal])).toEqual([
      ["08:15", "08:15"],
      ["20:00", "20:00"],
      ["after-breakfast", "07:45"],
      ["with-dinner", "20:30"],
    ]);
    expect(schedule.items.every((i) => i.delayMinutes === 60 && i.daysOfWeek === null)).toBe(true);
    expect(PutDoseScheduleRequest.safeParse(schedule).success).toBe(true);
  });

  it("marks only the muted medicine", () => {
    const schedule = buildDoseSchedule({
      plans: [fakePlan({ explicitTimes: ["08:00"] }), fakePlan({ id: "p2:v1", candidateId: OTHER, explicitTimes: ["09:00"] })],
      reminderPrefs: {},
      muted: { [CAND]: true },
      timezone: TZ,
    });
    expect(schedule.items.map((i) => [i.planKey, i.muted])).toEqual([
      [CAND, true],
      [OTHER, false],
    ]);
  });

  it("caps the medicine label at 120 code points, not UTF-16 units", () => {
    const name = "\u{1D49C}".repeat(130);
    const [item] = buildDoseSchedule({ plans: [fakePlan({ nameRaw: name, explicitTimes: ["08:00"] })], reminderPrefs: {}, muted: {}, timezone: TZ }).items;
    expect(Array.from(item.medicineLabel)).toHaveLength(120);
    expect(item.medicineLabel).toBe("\u{1D49C}".repeat(120));
  });
});

describe("syncDoses", () => {
  it("sends the schedule once and no PUT while the hash is unchanged", async () => {
    const { ctx, meera } = await seed();
    await setToken("bearer-1");
    route(meera.id);
    expect(await syncDoses(ctx(), { now: new Date("2026-12-10T06:00:00Z") })).toBeDefined();
    const putsAfterFirst = sentPuts().length;
    expect(putsAfterFirst).toBe(1);
    fetchMock.mockClear();
    route(meera.id);
    const second = await syncDoses(ctx(), { now: new Date("2026-12-10T06:00:00Z") });
    expect(second.status).toBe("unchanged");
    expect(sentPuts()).toHaveLength(0);
  });

  it("is skipped when signed out and sends nothing", async () => {
    const { ctx } = await seed();
    expect(await syncDoses(ctx(false))).toEqual({ status: "skipped", reason: "signed_out" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("drops the result when the profile switches while a request is in flight", async () => {
    const { ctx, manager, arjun, meera } = await seed();
    await setToken("bearer-1");
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).endsWith("/links")) {
        await gate;
        return json({ links: [link(meera.id)] });
      }
      return new Response(null, { status: 204 });
    });
    const pending = syncDoses(ctx());
    manager.switchTo(arjun.id);
    release();
    expect(await pending).toEqual({ status: "skipped", reason: "profile_changed" });
    expect(sentPuts()).toHaveLength(0);
  });

  it("sends the mute change for one medicine with its saved state", async () => {
    const { ctx, meera } = await seed();
    await setToken("bearer-1");
    route(meera.id);
    const result = await setDoseMute(ctx(), CAND, true);
    expect(result).toEqual({ status: "published" });
    const [[url, init]] = sentPuts();
    expect(String(url)).toContain(`/api/v1/subjects/${meera.id}/dose-schedule`);
    const body = JSON.parse(String((init as RequestInit).body));
    expect(PutDoseScheduleRequest.parse(body).items.every((i) => i.planKey !== CAND || i.muted)).toBe(true);
  });

  it("sends nothing when the only active link is granted to this account", async () => {
    const { ctx, meera } = await seedWithDose();
    await setToken("bearer-1");
    route(meera.id);
    expect(await syncDoses(ctx(true, GRANTEE), { now: NOW })).toEqual({ status: "skipped", reason: "no_active_link" });
    expect(sentScheduleGets()).toHaveLength(0);
    expect(sentPuts()).toHaveLength(0);
    expect(sentPosts()).toHaveLength(0);
  });

  it("clears cached mutes, hash, and sent-event memory on clearDoseSyncState so next sign-in re-syncs cleanly", async () => {
    const { ctx, meera } = await seedWithDose();
    await setToken("bearer-1");
    route(meera.id, {
      timezone: TZ,
      items: [{ planKey: CAND, medicineLabel: "Metformin", slotKey: "08:00", remindAtLocal: "08:00", delayMinutes: 60, daysOfWeek: null, muted: true }],
    });

    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "published" });
    expect(sentScheduleGets()).toHaveLength(1);
    expect(sentPuts()).toHaveLength(1);
    expect(sentPosts()).toHaveLength(1);
    expect(JSON.parse(String((sentPuts()[0]![1] as RequestInit).body)).items[0].muted).toBe(true);

    // Second sync uses cached mutes, hash, and sent set.
    fetchMock.mockClear();
    route(meera.id);
    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "unchanged" });
    expect(sentScheduleGets()).toHaveLength(0);
    expect(sentPuts()).toHaveLength(0);
    expect(sentPosts()).toHaveLength(0);

    // Sign-out clears all per-profile memory; next sign-in re-fetches mutes and re-syncs schedule & events.
    clearDoseSyncState();
    fetchMock.mockClear();
    route(meera.id, {
      timezone: TZ,
      items: [{ planKey: CAND, medicineLabel: "Metformin", slotKey: "08:00", remindAtLocal: "08:00", delayMinutes: 60, daysOfWeek: null, muted: false }],
    });

    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "published" });
    expect(sentScheduleGets()).toHaveLength(1);
    expect(sentPuts()).toHaveLength(1);
    expect(sentPosts()).toHaveLength(1);
    expect(JSON.parse(String((sentPuts()[0]![1] as RequestInit).body)).items[0].muted).toBe(false);
  });

  it("syncDoses with signedIn: false clears cached mutes, hash, and sent events", async () => {
    const { ctx, meera } = await seedWithDose();
    await setToken("bearer-1");
    route(meera.id);

    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "published" });
    expect(sentScheduleGets()).toHaveLength(1);
    expect(sentPuts()).toHaveLength(1);
    expect(sentPosts()).toHaveLength(1);

    fetchMock.mockClear();
    expect(await syncDoses(ctx(false), { now: NOW })).toEqual({ status: "skipped", reason: "signed_out" });
    expect(fetchMock).not.toHaveBeenCalled();

    route(meera.id);
    expect(await syncDoses(ctx(true), { now: NOW })).toEqual({ status: "published" });
    expect(sentScheduleGets()).toHaveLength(1);
    expect(sentPuts()).toHaveLength(1);
    expect(sentPosts()).toHaveLength(1);
  });

  it("setDoseMute with signedIn: false clears cached state without calling fetch", async () => {
    const { ctx, meera } = await seedWithDose();
    await setToken("bearer-1");
    route(meera.id);
    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "published" });

    fetchMock.mockClear();
    expect(await setDoseMute(ctx(false), CAND, true)).toEqual({ status: "skipped", reason: "signed_out" });
    expect(fetchMock).not.toHaveBeenCalled();

    route(meera.id);
    expect(await syncDoses(ctx(true), { now: NOW })).toEqual({ status: "published" });
    expect(sentScheduleGets()).toHaveLength(1);
    expect(sentPuts()).toHaveLength(1);
    expect(sentPosts()).toHaveLength(1);
  });

  it("clears cached state when the server responds with 401 and drops in-flight results on sign-out", async () => {
    const { ctx, meera } = await seedWithDose();
    await setToken("bearer-1");
    route(meera.id);
    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "published" });

    // 401 on a subsequent call resets memory so re-authentication re-fetches mutes and re-syncs.
    fetchMock.mockClear();
    fetchMock.mockResolvedValueOnce(json({ error: { code: "UNAUTHENTICATED", message: "Sign in.", retryable: false }, requestId: LINK_ID }, 401));
    expect(await setDoseMute(ctx(), CAND, true)).toEqual({ status: "failed", reason: "UNAUTHENTICATED", retryable: false });

    await setToken("bearer-2");
    fetchMock.mockClear();
    route(meera.id);
    expect(await syncDoses(ctx(), { now: NOW })).toEqual({ status: "published" });
    expect(sentScheduleGets()).toHaveLength(1);
    expect(sentPuts()).toHaveLength(1);
    expect(sentPosts()).toHaveLength(1);

    // Clearing state while a sync is in flight drops the result and leaves memory empty.
    clearDoseSyncState();
    fetchMock.mockClear();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    fetchMock.mockImplementation(async (url: string) => {
      if (String(url).endsWith("/links")) {
        await gate;
        return json({ links: [link(meera.id)] });
      }
      return json({ timezone: TZ, items: [] });
    });
    const pending = syncDoses(ctx(), { now: NOW });
    clearDoseSyncState();
    release();
    expect(await pending).toEqual({ status: "skipped", reason: "signed_out" });
    expect(sentScheduleGets()).toHaveLength(0);
    expect(sentPuts()).toHaveLength(0);
  });
});

describe("dosesNudge catalog", () => {
  it("never says missed", () => {
    expect(JSON.stringify(dosesNudge).toLowerCase()).not.toContain("missed");
  });
});
