import { IDBFactory } from "fake-indexeddb";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { choiceFor, choose, ComparisonView, conflictRows, prefillOnOpen, runComparison, versionOf, visitSuggestions } from "@/components/consultation/SourceComparison";
import { loadVisitReview } from "@/components/consultation/VisitVerification";
import { resolutionStillValid } from "@/lib/consultation/reconcile";
import { current } from "@/lib/consultation/reviewQueue";
import { editSegment, newSegment } from "@/lib/consultation/segments";
import { ConsultationRepository } from "@/lib/db/consultations";
import { DocumentRepository } from "@/lib/db/documents";
import { openDb } from "@/lib/db/idb";
import { PlanRepository } from "@/lib/db/plans";
import { ProfileRepository } from "@/lib/db/profiles";
import { createT } from "@/lib/i18n/t";
import { blockers, buildProposal, candidateRecord, MED_FIELDS } from "@/lib/plan/medication";
import { SessionManager } from "@/lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

// Synthetic visit and prescription that disagree on strength only.
const said = "Take Metformin 500 mg 1 tablet daily after breakfast";
const written = "Continue Metformin 250 milligram tablets. Take one tablet after breakfast every day.";
const t = createT("en-IN");

function extractReply(segmentId: string) {
  const ev = (quote: string) => { const startChar = written.indexOf(quote); return { segmentId, revision: 1, startChar, endChar: startChar + quote.length, quote }; };
  const present = (quote: string, value: unknown) => ({ status: "present", origin: "extraction", evidence: ev(quote), value });
  const missing = { status: "missing", origin: "extraction", evidence: null, value: null };
  return {
    schemaVersion: "1.0", requestId: crypto.randomUUID(), revision: 1, mode: "rules", warnings: [],
    candidates: [{
      id: crypto.randomUUID(), kind: "medication", uncertainty: ["SPEAKER_UNKNOWN"],
      name: present("Metformin", "Metformin"), strength: present("250 milligram", { value: 250, unit: "mg", raw: "250 milligram" }),
      dose: present("one tablet", { value: 1, unit: "tablet", raw: "one tablet" }), frequency: present("every day", "daily"),
      mealTiming: present("after breakfast", { relation: "after", meal: "breakfast" }), weekday: missing, explicitTimes: missing, startDate: missing,
    }],
  };
}
const answering = () => vi.fn(async (_url: string, init?: RequestInit) => {
  const body = JSON.parse(String(init?.body)) as { segments: { id: string }[] };
  return Response.json(extractReply(body.segments[0].id));
});

async function snapshot(db: IDBDatabase): Promise<Record<string, unknown[]>> {
  const names = Array.from(db.objectStoreNames);
  const tx = db.transaction(names, "readonly");
  const rows = await Promise.all(names.map((name) => new Promise<unknown[]>((resolve, reject) => {
    const req = tx.objectStore(name).getAll();
    req.onsuccess = () => resolve(req.result as unknown[]);
    req.onerror = () => reject(req.error);
  })));
  return Object.fromEntries(names.map((name, i) => [name, rows[i]]));
}

async function world() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  const [me, other] = TWO_PROFILES;
  await profiles.setActive(me.id);
  const consultations = new ConsultationRepository(db);
  const { draft, revision } = await consultations.create({
    profileId: me.id, source: "manual", fixtureId: null, locale: "en-IN",
    segments: [editSegment(newSegment(said), said, "doctor")],
  });
  const { profileId, consultationId, source, locale, segments } = revision;
  const transcript = { profileId, consultationId, source, locale, segments, revision: revision.revision };
  const loaded = await loadVisitReview(db, transcript, draft.createdAt, me.timezone);
  const docs = new DocumentRepository(db);
  const added = await docs.add(me.id, { type: "prescription", docDate: null, facility: null, notes: null, blob: new Blob(["synthetic"]), mime: "image/jpeg", width: 100, height: 100 });
  const doc = await docs.attachOcr(me.id, added.id, {
    engine: "tesseract.js", engineVersion: "test", processingPlace: "device", languages: ["eng"], createdAt: new Date().toISOString(),
    lines: [{ id: crypto.randomUUID(), text: written, box: { x: 0.1, y: 0.2, w: 0.6, h: 0.1 } }],
  });
  const manager = new SessionManager(me.id);
  const visit = visitSuggestions(loaded.proposals);
  const compare = (signal?: AbortSignal) => runComparison({
    doc, visit, visitRevision: transcript.revision, profileId: me.id, locale: "en-IN", timezone: me.timezone,
    manager, session: manager.current(), signal,
  });
  return { db, me, other, profiles, consultations, draft, transcript, loaded, docs, doc, manager, visit, compare };
}

afterEach(() => vi.unstubAllGlobals());

describe("visit and prescription comparison", () => {
  it("preselects no choice, and Decide later leaves the item in the queue", async () => {
    vi.stubGlobal("fetch", answering());
    const w = await world();
    const state = await w.compare();
    const rows = conflictRows(state);
    expect(rows.map((r) => [r.field, r.visit, r.document])).toEqual([["strength", "500 mg", "250 mg"]]);
    expect(choiceFor(state, rows[0])).toBeNull();
    const html = renderToStaticMarkup(<ComparisonView state={state} lang="en-IN" locale="en-IN" imageUrl="blob:test" t={t} onChoose={() => {}} />);
    expect(html).toContain("What was said");
    expect(html).toContain("On the prescription");
    expect(html).toContain("500 mg");
    expect(html).toContain("250 milligram");
    expect(html).toContain("<img");
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html).not.toMatch(/checked/);

    const later = choose(state, rows[0], "later");
    expect(choiceFor(later, rows[0])).toBe("later");
    expect(later.resolutions).toEqual([]);
    const item = current(w.loaded.queue)!;
    const visit = w.visit.find((s) => s.id === item.id)!;
    const opened = prefillOnOpen(later, visit, { visitRevision: 1, documentVersion: versionOf(await w.docs.get(w.me.id, w.doc.id)) });
    expect(opened).toMatchObject({ suggestion: visit, fromPrescription: [], changed: false });
    // Comparing changes nothing in the review queue: the item is still current and not done.
    expect(current(w.loaded.queue)?.id).toBe(item.id);
    expect(w.loaded.queue.done).toEqual([]);
    w.db.close();
  });

  it("prefills only the chosen prescription field and leaves method, words and checks to the receipt", async () => {
    vi.stubGlobal("fetch", answering());
    const w = await world();
    const state = choose(await w.compare(), conflictRows(await w.compare())[0], "document");
    expect(state.resolutions).toMatchObject([{ field: "strength", chosen: "document", value: "250 mg", visitRevision: 1 }]);
    const visit = w.visit[0];
    const opened = prefillOnOpen(state, visit, { visitRevision: 1, documentVersion: versionOf(await w.docs.get(w.me.id, w.doc.id)) });
    expect(opened.changed).toBe(false);
    expect(opened.fromPrescription).toEqual(["strength"]);
    expect(Object.keys(opened.suggestion).sort()).toEqual(["ambiguous", "evidence", "form", "id"]);
    expect(opened.suggestion.id).toBe(visit.id);
    expect(opened.suggestion.form).toEqual({ ...visit.form, strengthValue: "250", strengthUnit: "mg" });
    const { strength, ...rest } = visit.evidence;
    expect(strength).toBeDefined();
    expect(opened.suggestion.evidence).toEqual(rest);
    // The receipt cannot be saved from the prefill: the field needs words from the visit, a method and a check of every field.
    const built = buildProposal(opened.suggestion.id, opened.suggestion.form, opened.suggestion.evidence);
    if (!built.success) throw built.error;
    expect(blockers(w.transcript, built.data, null, t)).toContain(t("receipt.block.selectWords", { field: t("receipt.field.strength") }));
    const all = { method: "prescription_checked" as const, verifiedAt: new Date().toISOString(), attestedFields: [...MED_FIELDS] };
    expect(blockers(w.transcript, built.data, all, t)).toContain(t("receipt.block.selectWords", { field: t("receipt.field.strength") }));
    const plans = new PlanRepository(w.db);
    expect(await plans.listActive(w.me.id)).toEqual([]);
    w.db.close();
  });

  it("drops the resolution and asks again when the document was deleted", async () => {
    vi.stubGlobal("fetch", answering());
    const w = await world();
    const first = await w.compare();
    const state = choose(first, conflictRows(first)[0], "document");
    expect(await w.docs.remove(w.me.id, w.doc.id)).toBe(true);
    const version = versionOf(await w.docs.get(w.me.id, w.doc.id));
    expect(version).toBeNull();
    const opened = prefillOnOpen(state, w.visit[0], { visitRevision: 1, documentVersion: version });
    expect(opened).toMatchObject({ suggestion: w.visit[0], fromPrescription: [], changed: true, next: null });
    expect(t("receipt.compare.changed")).toBe("The source changed. Please choose again.");
    w.db.close();
  });

  it("drops resolutions when the document is edited or the transcript gets a new revision", async () => {
    vi.stubGlobal("fetch", answering());
    const w = await world();
    const first = await w.compare();
    const state = choose(first, conflictRows(first)[0], "visit");
    const segments = [editSegment(w.transcript.segments[0], said + ".", "doctor")];
    await w.consultations.addRevision(w.me.id, w.draft.id, 1, segments);
    expect(resolutionStillValid(state.resolutions[0], { visitRevision: 2, documentVersion: state.documentVersion, current: state.comparison })).toBe(false);
    expect(prefillOnOpen(state, w.visit[0], { visitRevision: 2, documentVersion: state.documentVersion })).toMatchObject({ changed: true, next: null, fromPrescription: [] });

    await new Promise((resolve) => setTimeout(resolve, 5));
    const edited = await w.docs.update(w.me.id, w.doc.id, { notes: "synthetic note" });
    expect(versionOf(edited)).not.toBe(state.documentVersion);
    expect(prefillOnOpen(state, w.visit[0], { visitRevision: 1, documentVersion: versionOf(edited) })).toMatchObject({ changed: true, next: null });
    w.db.close();
  });

  it("never changes an already active plan for the same medicine", async () => {
    vi.stubGlobal("fetch", answering());
    const w = await world();
    const proposal = [...w.loaded.proposals.values()][0];
    if (proposal.kind !== "medication") throw new Error("expected a medication");
    const plans = new PlanRepository(w.db);
    await plans.applyMedication({
      activeProfileId: w.me.id, transcript: null,
      record: candidateRecord(w.transcript, proposal, 1, { method: "prescription_checked", verifiedAt: new Date().toISOString(), attestedFields: [...MED_FIELDS] }),
    });
    const before = await snapshot(w.db);
    const reloaded = await loadVisitReview(w.db, w.transcript, w.draft.createdAt, w.me.timezone);
    const visit = visitSuggestions(reloaded.proposals);
    const state = await runComparison({
      doc: w.doc, visit, visitRevision: 1, profileId: w.me.id, locale: "en-IN", timezone: w.me.timezone, manager: w.manager, session: w.manager.current(),
    });
    const chosen = choose(state, conflictRows(state)[0], "document");
    prefillOnOpen(chosen, visit[0], { visitRevision: 1, documentVersion: versionOf(await w.docs.get(w.me.id, w.doc.id)) });
    expect(await snapshot(w.db)).toEqual(before);
    expect(await plans.listActive(w.me.id)).toHaveLength(1);
    w.db.close();
  });

  it("drops a document extraction that finishes after a profile switch", async () => {
    const fetch = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
    }));
    vi.stubGlobal("fetch", fetch);
    const w = await world();
    const before = await snapshot(w.db);
    const pending = w.compare();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    await w.profiles.setActive(w.other.id);
    w.manager.switchTo(w.other.id);
    await expect(pending).rejects.toBeTruthy();
    const after = await snapshot(w.db);
    expect({ ...after, meta: undefined, profiles: undefined }).toEqual({ ...before, meta: undefined, profiles: undefined });
    w.db.close();
  });
});
