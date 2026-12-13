import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { loadVisitReview, reviewAction } from "@/components/consultation/VisitVerification";
import { complete, current, defer, resumeDeferred } from "@/lib/consultation/reviewQueue";
import { editSegment, newSegment } from "@/lib/consultation/segments";
import { ConsultationRepository } from "@/lib/db/consultations";
import { openDb } from "@/lib/db/idb";
import { PendingReviewRepository } from "@/lib/db/pendingReview";
import { PlanRepository } from "@/lib/db/plans";
import { ProfileRepository } from "@/lib/db/profiles";
import { candidateRecord, MED_FIELDS } from "@/lib/plan/medication";
import { SessionManager } from "@/lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const words = "Take Metformin 500 mg 1 tablet daily after breakfast";
async function setup() {
  const factory = new IDBFactory();
  const db = await openDb(factory);
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  const [me, other] = TWO_PROFILES;
  await profiles.setActive(me.id);
  const consultations = new ConsultationRepository(db);
  const { draft, revision } = await consultations.create({
    profileId: me.id, source: "manual", fixtureId: null, locale: "en-IN",
    segments: [editSegment(newSegment(words), words, "doctor")],
  });
  const { profileId, consultationId, source, locale, segments } = revision;
  const transcript = { profileId, consultationId, source, locale, segments, revision: revision.revision };
  const review = () => loadVisitReview(db, transcript, draft.createdAt, me.timezone);
  const loaded = await review();
  const item = current(loaded.queue)!;
  const proposal = loaded.proposals.get(item.id)!;
  const pending = new PendingReviewRepository(db);
  const postpone = () => pending.defer({ activeProfileId: me.id, record: candidateRecord(transcript, proposal, 1, null), transcript: null });
  return { db, factory, transcript, draft, consultations, review, loaded, proposal, profiles, me, other, postpone };
}

describe("visit verification", () => {
  it("never maps voice to activation; urgency precedes navigation", () => {
    expect(reviewAction("later")).toBe("later");
    expect(reviewAction("next")).toBe("later");
    expect(reviewAction("stop")).toBe("close");
    expect(reviewAction("next, I cannot breathe")).toBe("urgent");
    for (const words of ["yes", "verify all", "add this task", "verified", "confirm"]) expect(reviewAction(words)).toBeNull();
  });
  it("advances exactly one item, preserving the next independent receipt", async () => {
    const w = await setup();
    const other = "Come back after 10 days at 10 am at City Clinic.";
    const segments = [...w.transcript.segments, editSegment(newSegment(other), other, "doctor")];
    await w.consultations.addRevision(w.me.id, w.draft.id, 1, segments);
    const { queue } = await loadVisitReview(w.db, { ...w.transcript, revision: 2, segments }, w.draft.createdAt, w.me.timezone);
    expect(queue.items.map((item) => item.kind)).toEqual(["medication", "followUp"]);
    const first = current(queue)!;
    const next = complete(complete(queue, first.id), first.id);
    expect(next.done).toEqual([first.id]);
    expect(current(next)?.id).not.toBe(first.id);
    expect(await new PlanRepository(w.db).listActive(w.me.id)).toEqual([]);
    w.db.close();
  });
  it("restores the same pending id after reopening and never puts it on Today", async () => {
    const w = await setup();
    await w.postpone();
    w.db.close();
    const db = await openDb(w.factory);
    const reopened = await loadVisitReview(db, w.transcript, w.draft.createdAt, w.me.timezone);
    expect(current(reopened.queue)).toBeNull();
    expect(current(resumeDeferred(reopened.queue))?.id).toBe(w.proposal.id);
    expect(await new PlanRepository(db).listActive(w.me.id)).toEqual([]);
    db.close();
  });
  it("drops obsolete deferrals on a new revision and starts with a fresh receipt identity", async () => {
    const w = await setup();
    await w.postpone();
    const segments = [editSegment(w.transcript.segments[0], words + ".", "doctor")];
    await w.consultations.addRevision(w.me.id, w.draft.id, 1, segments);
    const updated = await loadVisitReview(w.db, { ...w.transcript, revision: 2, segments }, w.draft.createdAt, w.me.timezone);
    expect(current(updated.queue)?.id).not.toBe(w.proposal.id);
    expect(updated.queue.deferred).toEqual([]);
    expect(await new PendingReviewRepository(w.db).listPending(w.me.id, w.draft.id, 1)).toEqual([]);
    w.db.close();
  });
  it("refuses work for the old profile after switching", async () => {
    const w = await setup();
    const manager = new SessionManager(w.me.id);
    const s = manager.current();
    await w.profiles.setActive(w.other.id);
    manager.switchTo(w.other.id);
    await expect(manager.commit(s, w.postpone)).rejects.toThrow();
    await expect(w.postpone()).rejects.toMatchObject({ code: "not_active" });
    expect(await new PendingReviewRepository(w.db).listPending(w.me.id, w.draft.id, 1)).toEqual([]);
    w.db.close();
  });
  it("keeps an explicit single confirmation idempotent and removes the pending item", async () => {
    const w = await setup();
    await w.postpone();
    expect(defer(w.loaded.queue, w.proposal.id).deferred).toEqual([w.proposal.id]);
    const plans = new PlanRepository(w.db);
    const record = candidateRecord(w.transcript, w.proposal, 1, {
      method: "prescription_checked", verifiedAt: new Date().toISOString(), attestedFields: [...MED_FIELDS],
    });
    const save = () => plans.applyMedication({ activeProfileId: w.me.id, transcript: null, record });
    const results = await Promise.all([save(), save()]);
    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(await plans.listActive(w.me.id)).toHaveLength(1);
    expect((await w.review()).queue.done).toEqual([w.proposal.id]);
    w.db.close();
  });
});
