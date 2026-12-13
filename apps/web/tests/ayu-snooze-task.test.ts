import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { DoseRepository } from "../lib/db/doses";
import { openDb } from "../lib/db/idb";
import type { MedicationPlan } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { snoozeChoices, snoozeEnd } from "../lib/plan/snooze";
import { SessionManager, StaleSessionError } from "../lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const [MEERA, ARJUN] = TWO_PROFILES.map((p) => p.id);
const base: MedicationPlan = {
  id: "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10:v1",
  profileId: MEERA,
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
  createdAt: "2026-11-30T04:00:00Z",
};
async function setup(plans: MedicationPlan[]) {
  const f = new IDBFactory();
  const db = await openDb(f);
  await seedTwo(new ProfileRepository(db));
  await new ProfileRepository(db).setActive(MEERA);
  await new Promise<void>((r) => {
    const t = db.transaction("medicationPlans", "readwrite");
    for (const p of plans) t.objectStore("medicationPlans").add(p);
    t.oncomplete = () => r();
  });
  return { f, db, doses: new DoseRepository(db) };
}

const raw = (db: IDBDatabase, store: string) =>
  new Promise<unknown[]>((r) => (db.transaction(store).objectStore(store).getAll().onsuccess = (e) => r((e.target as IDBRequest<unknown[]>).result)));

it("limits durations using the profile midnight", () => {
  expect(snoozeChoices(new Date("2026-11-30T23:40:00+05:30"), "Asia/Kolkata")).toEqual([15]);
});

it("only writes a snooze on confirmation and rejects stale previews", async () => {
  const { db, doses } = await setup([{ ...base, explicitTimes: ["09:00"], mealTiming: null }]);
  const session = new SessionManager(MEERA);
  const s = session.current();
  const now = new Date("2026-11-30T09:05:00+05:30");
  const save = () => session.commit(s, activeProfileId => doses.snooze({
    activeProfileId, occurrenceId: base.id + ":2026-11-30:09:00", minutes: 15,
    previewedAt: now, now, until: snoozeEnd(now, 15),
  }));
  const snapshot = async () => JSON.stringify(await Promise.all([raw(db, "medicationPlans"), raw(db, "doseReports")]));
  const before = await snapshot();
  expect(await raw(db, "snoozes")).toEqual([]);
  expect((await save()).created).toBe(true);
  expect((await save()).created).toBe(false);
  const saved = await raw(db, "snoozes");
  expect(saved).toHaveLength(1);
  session.switchTo(ARJUN);
  await expect(save()).rejects.toThrow(StaleSessionError);
  expect(await raw(db, "snoozes")).toEqual(saved);
  expect(await snapshot()).toEqual(before);
  db.close();
});
