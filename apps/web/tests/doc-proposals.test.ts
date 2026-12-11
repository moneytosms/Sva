import type { TranscriptRevision } from "@sva/contracts";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, expect, it, vi } from "vitest";
import { DocumentRepository } from "../lib/db/documents";
import { openDb } from "../lib/db/idb";
import { ApplyRejected, PlanRepository } from "../lib/db/plans";
import { ProfileRepository } from "../lib/db/profiles";
import { extractDocumentProposals, revisionFromOcr } from "../lib/documents/proposals";
import { buildProposal, candidateRecord, MED_FIELDS } from "../lib/plan/medication";
import { SessionManager } from "../lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const profileId = TWO_PROFILES[0].id;
const text = "Continue metformin 500 milligram tablets. Take one tablet after breakfast every day.";
async function world() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles); await profiles.setActive(profileId);
  const docs = new DocumentRepository(db);
  const added = await docs.add(profileId, { type: "prescription", docDate: null, facility: null, notes: null, blob: new Blob(["synthetic"]), mime: "image/jpeg", width: 100, height: 100 });
  const doc = await docs.attachOcr(profileId, added.id, { engine: "tesseract.js", engineVersion: "test", processingPlace: "device", languages: ["eng"], createdAt: new Date().toISOString(), lines: [{ id: crypto.randomUUID(), text, box: { x: 0.1, y: 0.2, w: 0.5, h: 0.1 } }] });
  return { db, doc, plans: new PlanRepository(db), profiles };
}
function response(segmentId: string) {
  const ev = (quote: string) => { const startChar = text.indexOf(quote); return { segmentId, revision: 1, startChar, endChar: startChar + quote.length, quote }; };
  const present = (quote: string, value: unknown) => ({ status: "present", origin: "extraction", evidence: ev(quote), value });
  const missing = { status: "missing", origin: "extraction", evidence: null, value: null };
  return { schemaVersion: "1.0", requestId: crypto.randomUUID(), revision: 1, mode: "rules", warnings: [], candidates: [{ id: crypto.randomUUID(), kind: "medication", uncertainty: ["SPEAKER_UNKNOWN"], name: present("metformin", "metformin"), strength: present("500 milligram", { value: 500, unit: "mg", raw: "500 milligram" }), dose: present("one tablet", { value: 1, unit: "tablet", raw: "one tablet" }), frequency: present("every day", "daily"), mealTiming: present("after breakfast", { relation: "after", meal: "breakfast" }), weekday: missing, explicitTimes: missing, startDate: missing }] };
}
const count = (db: IDBDatabase, store: string) => new Promise<number>((resolve, reject) => { const req = db.transaction(store).objectStore(store).count(); req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
afterEach(() => vi.unstubAllGlobals());
it("keeps OCR unlabelled and extraction writes no rows, with stable identity across rereads", async () => {
  const { db, doc } = await world();
  const first = revisionFromOcr(doc, profileId, "en-IN");
  expect(first.revision.consultationId).toMatch(/^[0-9a-f-]{14}4/);
  expect(first.revision.segments[0]).toMatchObject({ id: doc.ocr!.lines[0].id, speaker: "unknown", attributionSource: "none" });
  vi.stubGlobal("fetch", vi.fn(async (_url, init) => { const request = JSON.parse(String(init?.body)); return Response.json(response(request.segments[0].id)); }));
  const opts = { profileId, locale: "en-IN" as const, timezone: "Asia/Kolkata", signal: new AbortController().signal };
  const a = await extractDocumentProposals(doc, opts);
  const changed = { ...doc, ocr: { ...doc.ocr!, lines: doc.ocr!.lines.map((line) => ({ ...line, id: crypto.randomUUID() })) } };
  const b = await extractDocumentProposals(changed, opts);
  expect(a.checked.suggestions[0].id).toBe(b.checked.suggestions[0].id);
  expect(a.checked.suggestions[0].form.startDate).toBe("");
  expect(a.boxBySegmentId.get(a.checked.suggestions[0].evidence.name!.segmentId)).toEqual(doc.ocr!.lines[0].box);
  expect([await count(db, "candidates"), await count(db, "medicationPlans")]).toEqual([0, 0]);
});
it("requires attribution, each field and prescription method inside the transaction", async () => {
  const { db, doc, plans, profiles } = await world();
  vi.stubGlobal("fetch", vi.fn(async (_url, init) => { const request = JSON.parse(String(init?.body)); return Response.json(response(request.segments[0].id)); }));
  const result = await extractDocumentProposals(doc, { profileId, locale: "en-IN", timezone: "Asia/Kolkata", signal: new AbortController().signal });
  const suggestion = result.checked.suggestions[0];
  const built = buildProposal(suggestion.id, suggestion.form, suggestion.evidence);
  if (!built.success) throw built.error;
  const transcript = { ...result.revision, segments: result.revision.segments.map((segment) => ({ ...segment, speaker: "doctor" as const, attributionSource: "user_labeled" as const })) };
  const verifiedAt = new Date().toISOString();
  const apply = (record: ReturnType<typeof candidateRecord>, source: TranscriptRevision = transcript) => plans.applyMedication({ activeProfileId: profileId, record, transcript: source });
  const all = { method: "prescription_checked" as const, verifiedAt, attestedFields: [...MED_FIELDS] };
  await expect(apply(candidateRecord(result.revision, built.data, 1, all), result.revision)).rejects.toBeInstanceOf(ApplyRejected);
  await expect(apply(candidateRecord(transcript, built.data, 1, { ...all, attestedFields: [] }))).rejects.toBeInstanceOf(ApplyRejected);
  await expect(apply(candidateRecord(transcript, built.data, 1, { ...all, method: "clinician_confirmed" }))).rejects.toBeInstanceOf(ApplyRejected);
  expect([await count(db, "candidates"), await count(db, "medicationPlans")]).toEqual([0, 0]);
  const record = candidateRecord(transcript, built.data, 1, all);
  await profiles.setActive(TWO_PROFILES[1].id);
  await expect(apply(record)).rejects.toThrow("profile is not the active profile");
  await profiles.setActive(profileId);
  const [a, b] = await Promise.all([apply(record), apply(record)]);
  expect([a.created, b.created].sort()).toEqual([false, true]);
  expect(await count(db, "medicationPlans")).toBe(1);
  await expect(apply(candidateRecord(transcript, built.data, 1, { ...all, method: "clinician_confirmed" }))).rejects.toBeInstanceOf(ApplyRejected);
});

it("drops pending extraction when switching profiles", async () => {
  const { db, doc } = await world();
  const manager = new SessionManager(profileId);
  const session = manager.current();
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    return new Promise<Response>((_, reject) => {
      init.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    });
  });
  vi.stubGlobal("fetch", fetch);
  const pending = manager.guard(session, extractDocumentProposals(doc, {
    profileId, locale: "en-IN", timezone: "Asia/Kolkata", signal: session.signal,
  }));
  expect(fetch).toHaveBeenCalledWith("/api/extract", expect.objectContaining({ signal: session.signal }));
  manager.switchTo(TWO_PROFILES[1].id);
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect([await count(db, "candidates"), await count(db, "medicationPlans")]).toEqual([0, 0]);
});
