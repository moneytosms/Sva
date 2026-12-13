import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { DoseRepository } from "../lib/db/doses";
import { openDb } from "../lib/db/idb";
import type { MedicationPlan } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { readFileSync } from "node:fs";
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

it("writes one report only for the confirmed session, never changes the plan", async () => {
  const { db, doses } = await setup([{ ...base, explicitTimes: ["09:00"], mealTiming: null }]);
  const session = new SessionManager(MEERA);
  const s = session.current();
  const save = () => session.commit(s, activeProfileId => doses.report({
    activeProfileId, occurrenceId: base.id + ":2026-11-30:09:00", status: "taken",
    now: new Date("2026-11-30T09:05:00+05:30"),
  }));
  const plans = await raw(db, "medicationPlans");
  expect(await raw(db, "doseReports")).toEqual([]);
  expect((await save()).created).toBe(true);
  expect((await save()).created).toBe(false);
  const rows = await raw(db, "doseReports");
  expect(rows).toHaveLength(1);
  session.switchTo(ARJUN);
  await expect(save()).rejects.toThrow(StaleSessionError);
  expect(await raw(db, "doseReports")).toEqual(rows);
  expect(await raw(db, "medicationPlans")).toEqual(plans);
  db.close();
});

it("keeps urgent screening for seeded symptom text and interprets no reading", () => {
  const task = readFileSync("components/ayu/tasks/SelfReportTask.tsx", "utf8");
  expect(task).not.toMatch(/missed|high|normal/i);
  expect(task).toContain("initialText={draft.text}");
  expect(task).toContain("initialUnit={draft.unit}");
  const form = readFileSync("components/RecordSymptom.tsx", "utf8");
  expect(form).toContain('initialText ?? ""');
  expect(form.indexOf("draftSymptom(")).toBeLessThan(form.indexOf(".commit("));
  expect(readFileSync("lib/plan/symptom.ts", "utf8")).toContain("isUrgent(text)");
});
