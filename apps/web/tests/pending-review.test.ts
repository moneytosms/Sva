import type { Evidence, TranscriptRevision } from "@sva/contracts";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { ConsultationRepository } from "../lib/db/consultations";
import { DeletionRepository } from "../lib/db/deletion";
import { openDb } from "../lib/db/idb";
import { PendingRejected, PendingReviewRepository } from "../lib/db/pendingReview";
import { PlanRepository } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { buildProposal, candidateRecord, EMPTY_FORM, evidenceFromSelection, MED_FIELDS, type MedField, type MedForm, type Verification } from "../lib/plan/medication";
import { editSegment, newSegment } from "../lib/consultation/segments";
import type { StoredRevision } from "../lib/consultation/model";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const [MEERA, ARJUN] = TWO_PROFILES.map((p) => p.id);
const DOCTOR = "Continue metformin 500 milligram tablets. Take one tablet after breakfast every day.";
const FORM: MedForm = { ...EMPTY_FORM, name: "metformin", strengthValue: "500", doseValue: "1", frequency: "daily", mealRelation: "after", meal: "breakfast" };
const QUOTES: Partial<Record<MedField, string>> = {
  name: "metformin",
  strength: "500 milligram",
  dose: "one tablet",
  frequency: "every day",
  mealTiming: "after breakfast",
};
const ALL: Verification = { method: "prescription_checked", verifiedAt: "2026-11-30T10:00:00Z", attestedFields: [...MED_FIELDS] };
const PROPOSAL_ID = "7a9e2c1e-0b7d-4e57-9a43-3c5f1d2b8e10";

const asTranscript = ({ savedAt: _s, ...t }: StoredRevision): TranscriptRevision => {
  void _s;
  return t as TranscriptRevision;
};

async function world() {
  const f = new IDBFactory();
  const db = await openDb(f);
  await seedTwo(new ProfileRepository(db));
  await new ProfileRepository(db).setActive(MEERA);
  const consultations = new ConsultationRepository(db);
  const { draft, revision } = await consultations.create({
    profileId: MEERA,
    source: "manual",
    fixtureId: null,
    locale: "en-IN",
    segments: [newSegment(DOCTOR), newSegment("Okay.")],
  });
  const r2 = await consultations.addRevision(MEERA, draft.id, 1, [editSegment(revision.segments[0], DOCTOR, "doctor"), revision.segments[1]]);
  return { f, db, draft, t: asTranscript(r2 as StoredRevision), pending: new PendingReviewRepository(db), plans: new PlanRepository(db), consultations };
}

function evidenceFor(t: TranscriptRevision): Partial<Record<MedField, Evidence>> {
  const seg = t.segments[0];
  return Object.fromEntries(
    Object.entries(QUOTES).map(([k, q]) => {
      const at = seg.text.indexOf(q!);
      return [k, evidenceFromSelection(seg.text, at, at + q!.length, seg.id, t.revision)!];
    }),
  );
}

// Needs review: no verification. Same proposal id on every call.
function pendingRecord(t: TranscriptRevision) {
  const p = buildProposal(PROPOSAL_ID, FORM, evidenceFor(t));
  if (!p.success) throw p.error;
  return candidateRecord(t, p.data, 1, null);
}

function verifiedRecord(t: TranscriptRevision) {
  const p = buildProposal(PROPOSAL_ID, FORM, evidenceFor(t));
  if (!p.success) throw p.error;
  return candidateRecord(t, p.data, 1, ALL);
}

const rejects = async (p: Promise<unknown>, code: string) => {
  await expect(p).rejects.toBeInstanceOf(PendingRejected);
  await expect(p).rejects.toMatchObject({ code });
};

const row = (db: IDBDatabase, key: IDBValidKey) =>
  new Promise<unknown>((resolve) => {
    const r = db.transaction("candidates").objectStore("candidates").get(key);
    r.onsuccess = () => resolve(r.result);
  });

describe("unresolved visit items kept for review", () => {
  it("defers a medication, survives reopen, and listPending returns it", async () => {
    const w = await world();
    const rec = pendingRecord(w.t);
    expect(await w.pending.defer({ activeProfileId: MEERA, record: rec, transcript: null })).toEqual({ created: true });
    expect(await w.pending.defer({ activeProfileId: MEERA, record: rec, transcript: null })).toEqual({ created: false });
    w.db.close();

    const db = await openDb(w.f);
    const listed = await new PendingReviewRepository(db).listPending(MEERA, w.draft.id, 2);
    expect(listed).toEqual([rec]);
  });

  it("a deferred medication is never active; applying later replaces it with applied; deferring again is rejected", async () => {
    const w = await world();
    await w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null });
    expect(await w.plans.listActive(MEERA)).toEqual([]);
    expect(await w.plans.listVersions(MEERA)).toEqual([]);

    const applied = await w.plans.applyMedication({ activeProfileId: MEERA, record: verifiedRecord(w.t), transcript: null });
    expect(applied.created).toBe(true);
    expect((await w.plans.listActive(MEERA)).map((p) => p.id)).toEqual([applied.plan.id]);
    expect(await row(w.db, PROPOSAL_ID)).toMatchObject({ state: "applied" });
    expect(await w.pending.listPending(MEERA, w.draft.id, 2)).toEqual([]);
    await rejects(w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null }), "already_applied");
  });

  it("rejects evidence whose quote does not match the transcript", async () => {
    const w = await world();
    const ev = evidenceFor(w.t);
    ev.name = { ...ev.name!, quote: "metfarmin" };
    const p = buildProposal(PROPOSAL_ID, FORM, ev);
    if (!p.success) throw p.error;
    await rejects(w.pending.defer({ activeProfileId: MEERA, record: candidateRecord(w.t, p.data, 1, null), transcript: null }), "bad_evidence");
    expect(await row(w.db, PROPOSAL_ID)).toBeUndefined();
  });

  it("after a new revision the old rows are hidden and dropped; a deferral from an old revision is stale", async () => {
    const w = await world();
    await w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null });
    const r3 = await w.consultations.addRevision(MEERA, w.draft.id, 2, w.t.segments);
    const t3 = asTranscript(r3);
    expect(await w.pending.listPending(MEERA, w.draft.id, 3)).toEqual([]);
    expect(await w.pending.dropStale(MEERA, w.draft.id, 3)).toBe(1);
    expect(await row(w.db, PROPOSAL_ID)).toBeUndefined();

    await rejects(w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null }), "stale_revision");
    expect(await w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(t3), transcript: null })).toEqual({ created: true });
    expect((await w.pending.listPending(MEERA, w.draft.id, 3)).map((r) => r.proposal.id)).toEqual([PROPOSAL_ID]);
  });

  it("another profile cannot list or discard the row; an inactive profile is rejected", async () => {
    const w = await world();
    await w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null });
    expect(await w.pending.listPending(ARJUN, w.draft.id, 2)).toEqual([]);
    await rejects(w.pending.discard(ARJUN, PROPOSAL_ID), "not_active");
    expect((await w.pending.listPending(MEERA, w.draft.id, 2)).map((r) => r.proposal.id)).toEqual([PROPOSAL_ID]);

    await rejects(w.pending.defer({ activeProfileId: ARJUN, record: pendingRecord(w.t), transcript: null }), "not_active");
  });

  it("discard removes a pending row; deleting the consultation removes pending rows", async () => {
    const w = await world();
    await w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null });
    await w.pending.discard(MEERA, PROPOSAL_ID);
    expect(await row(w.db, PROPOSAL_ID)).toBeUndefined();

    await w.pending.defer({ activeProfileId: MEERA, record: pendingRecord(w.t), transcript: null });
    const preview = await new DeletionRepository(w.db).preview({ kind: "consultation", profileId: MEERA, consultationId: w.draft.id });
    expect(preview.counts.candidates).toBe(1);
    await new DeletionRepository(w.db).remove(preview, MEERA);
    expect(await row(w.db, PROPOSAL_ID)).toBeUndefined();
  });
});
