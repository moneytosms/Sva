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
import { buildDoseSchedule, setDoseMute, syncDoses } from "../lib/sharing/doses";
import type { SyncContext } from "../lib/sharing/publish";

const LINK_ID = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c02";
const GRANTEE = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c03";
const CAND = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c04";
const OTHER = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c05";

let idb: IDBFactory;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(async () => {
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
  const [meera, arjun] = await profiles.seedDemo();
  await profiles.setActive(meera.id);
  const repos = {
    plans: new PlanRepository(db),
    doses: new DoseRepository(db),
    observations: new ObservationRepository(db),
    sharing: new SharingRepository(db),
  };
  const manager = new SessionManager(meera.id);
  const ctx = (signedIn = true): SyncContext => ({ manager, session: manager.current(), profile: meera, repos, signedIn });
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
});

describe("dosesNudge catalog", () => {
  it("never says missed", () => {
    expect(JSON.stringify(dosesNudge).toLowerCase()).not.toContain("missed");
  });
});
