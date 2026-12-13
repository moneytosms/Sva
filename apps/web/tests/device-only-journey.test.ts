import type { TranscriptRevision } from "@sva/contracts";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { suggestMedications } from "../lib/consultation/extract";
import type { StoredRevision } from "../lib/consultation/model";
import { editSegment, newSegment } from "../lib/consultation/segments";
import { ConsultationRepository } from "../lib/db/consultations";
import { openDb } from "../lib/db/idb";
import { PlanRepository } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import {
  blockers,
  buildProposal,
  candidateRecord,
  EMPTY_FORM,
  evidenceFromSelection,
  MED_FIELDS,
  type MedField,
  type MedForm,
  type Verification,
} from "../lib/plan/medication";
import {
  blockedAttempts,
  readProcessingMode,
  resetBlockedAttempts,
  setCurrentMode,
  writeProcessingMode,
} from "../lib/processing/mode";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const MEERA = TWO_PROFILES[0].id;
const DOCTOR = "Continue metformin 500 milligram tablets. Take one tablet after breakfast every day.";
const FORM: MedForm = {
  ...EMPTY_FORM,
  name: "metformin",
  strengthValue: "500",
  doseValue: "1",
  frequency: "daily",
  mealRelation: "after",
  meal: "breakfast",
};
const QUOTES: Partial<Record<MedField, string>> = {
  name: "metformin",
  strength: "500 milligram",
  dose: "one tablet",
  frequency: "every day",
  mealTiming: "after breakfast",
};
const VERIFICATION: Verification = {
  method: "prescription_checked",
  verifiedAt: "2026-12-13T04:00:00Z",
  attestedFields: [...MED_FIELDS],
};

function toRevision(stored: StoredRevision): TranscriptRevision {
  const { savedAt: _savedAt, ...rest } = stored;
  void _savedAt;
  return rest;
}

function evidenceFromRevision1(t: TranscriptRevision) {
  const seg = t.segments[0];
  return Object.fromEntries(
    Object.entries(QUOTES).flatMap(([field, quote]) => {
      if (!quote) return [];
      const at = seg.text.indexOf(quote);
      const ev = evidenceFromSelection(seg.text, at, at + quote.length, seg.id, 1);
      return ev ? [[field, ev]] : [];
    }),
  );
}

async function seedWorld(factory: IDBFactory) {
  const db = await openDb(factory);
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  await profiles.setActive(MEERA);
  return db;
}

describe("device-only typed care journey", () => {
  afterEach(() => {
    setCurrentMode("connected");
    resetBlockedAttempts();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("adds a typed transcript, verifies every critical field from revision 1, and survives db reopen with zero network calls", async () => {
    const factory = new IDBFactory();
    const db = await seedWorld(factory);
    await writeProcessingMode(db, "device_only");
    setCurrentMode(await readProcessingMode(db));
    resetBlockedAttempts();

    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchSpy);

    const consultations = new ConsultationRepository(db);
    const { draft, revision } = await consultations.create({
      profileId: MEERA,
      source: "manual",
      fixtureId: null,
      locale: "en-IN",
      segments: [editSegment(newSegment(DOCTOR), DOCTOR, "doctor")],
    });
    expect(revision.revision).toBe(1);

    const t = toRevision(revision);
    const built = buildProposal(
      "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10",
      FORM,
      evidenceFromRevision1(t),
    );
    if (!built.success) throw built.error;
    expect(blockers(t, built.data, VERIFICATION)).toEqual([]);

    const plans = new PlanRepository(db);
    const applied = await plans.applyMedication({
      activeProfileId: MEERA,
      record: candidateRecord(t, built.data, 1, VERIFICATION),
      transcript: null,
    });
    expect(applied.created).toBe(true);
    db.close();

    const reopened = await openDb(factory);
    expect(await readProcessingMode(reopened)).toBe("device_only");
    const activePlans = await new PlanRepository(reopened).listActive(MEERA);
    expect(activePlans).toHaveLength(1);
    expect(activePlans[0]).toMatchObject({
      id: applied.plan.id,
      consultationId: draft.id,
      transcriptRevision: 1,
      nameRaw: "metformin",
      strength: { value: 500, unit: "mg" },
      dose: { value: 1, unit: "tablet" },
      frequency: "daily",
      mealTiming: { relation: "after", meal: "breakfast" },
      status: "active",
      verification: {
        method: "prescription_checked",
        attestedFields: [...MED_FIELDS],
      },
    });
    expect(activePlans[0].provenance.quotes.map((q) => q.quote)).toEqual([
      "metformin",
      "500 milligram",
      "one tablet",
      "every day",
      "after breakfast",
    ]);
    expect((await new ConsultationRepository(reopened).list(MEERA)).map((d) => d.id)).toEqual([draft.id]);
    reopened.close();

    expect(blockedAttempts()).toBe(0);
    expect(fetchSpy).toHaveBeenCalledTimes(0);
  });

  it("keeps records created before switching to device-only mode", async () => {
    const factory = new IDBFactory();
    const db = await seedWorld(factory);
    await writeProcessingMode(db, "connected");
    setCurrentMode("connected");

    const consultations = new ConsultationRepository(db);
    const { draft, revision } = await consultations.create({
      profileId: MEERA,
      source: "manual",
      fixtureId: null,
      locale: "en-IN",
      segments: [editSegment(newSegment(DOCTOR), DOCTOR, "doctor")],
    });
    const t = toRevision(revision);
    const built = buildProposal(
      "8b1e2c1e-0b7d-4e57-9a43-3c5f1d2b8e11",
      FORM,
      evidenceFromRevision1(t),
    );
    if (!built.success) throw built.error;
    await new PlanRepository(db).applyMedication({
      activeProfileId: MEERA,
      record: candidateRecord(t, built.data, 1, VERIFICATION),
      transcript: null,
    });

    await writeProcessingMode(db, "device_only");
    setCurrentMode("device_only");
    resetBlockedAttempts();
    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchSpy);
    db.close();

    const reopened = await openDb(factory);
    expect(await readProcessingMode(reopened)).toBe("device_only");
    expect((await new ConsultationRepository(reopened).list(MEERA)).map((d) => d.id)).toEqual([draft.id]);
    expect((await new PlanRepository(reopened).listActive(MEERA)).map((p) => p.nameRaw)).toEqual(["metformin"]);
    reopened.close();

    expect(blockedAttempts()).toBe(0);
    expect(fetchSpy).toHaveBeenCalledTimes(0);
  });

  it("suggests from local evidence in device-only mode while manual selection still completes", async () => {
    const factory = new IDBFactory();
    const db = await seedWorld(factory);
    await writeProcessingMode(db, "device_only");
    setCurrentMode("device_only");
    resetBlockedAttempts();

    const fetchSpy = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchSpy);

    const consultations = new ConsultationRepository(db);
    const { revision } = await consultations.create({
      profileId: MEERA,
      source: "manual",
      fixtureId: null,
      locale: "en-IN",
      segments: [editSegment(newSegment(DOCTOR), DOCTOR, "doctor")],
    });
    const t = toRevision(revision);

    await expect(
      suggestMedications(t, {
        sessionId: crypto.randomUUID(),
        consultationAt: "2026-12-13T04:00:00Z",
        timezone: "Asia/Kolkata",
        signal: new AbortController().signal,
      }),
    ).resolves.toMatchObject({
      place: "device", dropped: 0,
      suggestions: [{ form: { name: "metformin" }, evidence: { name: { segmentId: t.segments[0].id, quote: "metformin" } } }],
    });
    expect(blockedAttempts()).toBe(0);
    expect(fetchSpy).toHaveBeenCalledTimes(0);

    const built = buildProposal(
      "9c2e2c1e-0b7d-4e57-9a43-3c5f1d2b8e12",
      FORM,
      evidenceFromRevision1(t),
    );
    if (!built.success) throw built.error;
    await new PlanRepository(db).applyMedication({
      activeProfileId: MEERA,
      record: candidateRecord(t, built.data, 1, VERIFICATION),
      transcript: null,
    });
    db.close();

    const reopened = await openDb(factory);
    expect(await new PlanRepository(reopened).listActive(MEERA)).toHaveLength(1);
    reopened.close();
    expect(blockedAttempts()).toBe(0);
    expect(fetchSpy).toHaveBeenCalledTimes(0);
  });
});
