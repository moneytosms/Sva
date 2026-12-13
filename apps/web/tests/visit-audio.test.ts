import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { DeletionRepository } from "../lib/db/deletion";
import { ConsultationRepository } from "../lib/db/consultations";
import { buildExport } from "../lib/db/export";
import { DB_NAME, DB_VERSION, openDb, request, STORE_REGISTRY, type StoreName, transact } from "../lib/db/idb";
import { DEMO_PROFILES, PROFILE_SCHEMA_VERSION, Profile, ProfileRepository } from "../lib/db/profiles";
import { VISIT_LIMIT_MS, VisitAudioRejected, VisitAudioRepository } from "../lib/db/visitAudio";
import { seedTwo } from "./helpers/twoProfiles";

const CONSENT = "2026-12-01T10:00:00.000Z";
const PART_MIME = "audio/webm";
const clip = (text: string) => new Blob([text], { type: "audio/webm;codecs=opus" });

async function setup() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [meera, arjun] = await seedTwo(profiles);
  await profiles.setActive(meera.id);
  return { db, profiles, visits: new VisitAudioRepository(db), meera: meera.id, arjun: arjun.id };
}

async function rejectsWith(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(VisitAudioRejected);
  await expect(p).rejects.toHaveProperty("code", code);
}

const countRows = (db: IDBDatabase, store: StoreName) => request(db.transaction(store, "readonly").objectStore(store).count());

// The v8 schema: every store except the two v9 visit stores, with the same keys and indexes.
async function openV8(f: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = f.open(DB_NAME, 8);
    r.onupgradeneeded = () => {
      for (const [name, info] of Object.entries(STORE_REGISTRY)) {
        if (name.startsWith("visit")) continue;
        const store = r.result.createObjectStore(name, { keyPath: info.keyPath });
        if (info.index) store.createIndex(info.index, info.index);
      }
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

describe("visit audio storage (#304)", () => {
  it("links a stopped visit to one retained consultation and keeps the recording date", async () => {
    const { db, visits, meera } = await setup();
    const drafts = new ConsultationRepository(db);
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("audio"), 5000);
    await visits.setState(meera, rec.id, "stopped");
    const segment = { id: crypto.randomUUID(), text: "Return in two weeks.", startMs: 0, endMs: 1200,
      speaker: "unknown", attributionSource: "none" } as const;
    const keep = (signal = new AbortController().signal) => visits.retainServerTranscript(meera, rec.id, [segment], [], signal);
    const cancelled = new AbortController();
    cancelled.abort();
    await expect(keep(cancelled.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(await drafts.list(meera)).toEqual([]);
    expect((await visits.get(meera, rec.id))?.transcript).toBeNull();
    const [one, two] = await Promise.all([keep(), keep()]);
    expect(one.id).toBe(two.id);
    expect(one.createdAt).toBe(rec.startedAt);
    expect((await drafts.revisions(meera, one.id))[0].segments).toEqual([segment]);
    expect((await visits.get(meera, rec.id))?.transcript?.consultationId).toBe(one.id);
    expect(await drafts.list(meera)).toHaveLength(1);
  });

  it("upgrades a v8 database to v9 and keeps its profile and plan rows", async () => {
    const f = new IDBFactory();
    const v8 = await openV8(f);
    const now = "2026-11-30T04:00:00.000Z";
    const profile = Profile.parse({ ...DEMO_PROFILES[0], synthetic: true, createdAt: now, updatedAt: now, schemaVersion: PROFILE_SCHEMA_VERSION });
    await transact(v8, ["profiles", "meta", "medicationPlans"], "readwrite", async (t) => {
      await request(t.objectStore("profiles").add(profile));
      await request(t.objectStore("meta").put({ key: "activeProfileId", value: profile.id }));
      await request(t.objectStore("medicationPlans").add({ id: "v8-plan", profileId: profile.id }));
    });
    v8.close();

    const db = await openDb(f);
    expect(db.version).toBe(DB_VERSION);
    expect(db.objectStoreNames.contains("visitRecordings")).toBe(true);
    expect(db.objectStoreNames.contains("visitAudioChunks")).toBe(true);
    const repo = new ProfileRepository(db);
    expect((await repo.getActive())?.id).toBe(profile.id);
    expect((await repo.get(profile.id))?.displayName).toBe(profile.displayName);
    expect(await request(db.transaction("medicationPlans", "readonly").objectStore("medicationPlans").get("v8-plan"))).toEqual({
      id: "v8-plan",
      profileId: profile.id,
    });
  });

  it("returns a part's chunks in seq order with the part's mime type", async () => {
    const { visits, meera } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), 5000);
    await visits.appendChunk(meera, rec.id, part, 1, clip("b"), 5000);
    await visits.appendChunk(meera, rec.id, part, 2, clip("c"), 5000);

    const blob = await visits.partBlob(meera, rec.id, part);
    expect(blob.type).toBe(PART_MIME);
    expect(await new Response(blob).text()).toBe("abc");
    expect((await visits.get(meera, rec.id))?.parts[0]).toMatchObject({ bytes: 3, durationMs: 15000 });
  });

  it("rejects a skipped seq and writes nothing for a repeated seq", async () => {
    const { db, visits, meera } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), 5000);
    await visits.appendChunk(meera, rec.id, part, 1, clip("b"), 5000);

    await rejectsWith(visits.appendChunk(meera, rec.id, part, 3, clip("d"), 5000), "bad_order");
    expect(await countRows(db, "visitAudioChunks")).toBe(2);
    await visits.appendChunk(meera, rec.id, part, 2, clip("c"), 5000);
    await visits.appendChunk(meera, rec.id, part, 2, clip("c"), 5000);
    expect(await countRows(db, "visitAudioChunks")).toBe(3);
    expect((await visits.get(meera, rec.id))?.parts[0].durationMs).toBe(15000);
  });

  it("refuses writes for a profile that is not active", async () => {
    const { profiles, visits, meera, arjun } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    await profiles.setActive(arjun);
    await rejectsWith(visits.create(meera, "en-IN", CONSENT), "not_active");
    await rejectsWith(visits.startPart(meera, rec.id, PART_MIME, 0), "not_active");
    await rejectsWith(visits.appendChunk(meera, rec.id, 0, 0, clip("a"), 5000), "not_active");
  });

  it("keeps another profile's recordings out of reach", async () => {
    const { visits, meera, arjun } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), 5000);

    expect(await visits.get(arjun, rec.id)).toBeNull();
    expect(await visits.list(arjun)).toEqual([]);
    await rejectsWith(visits.partBlob(arjun, rec.id, part), "not_found");
  });

  it("removeAudio deletes every chunk, keeps the row and blocks playback", async () => {
    const { db, visits, meera } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), 5000);
    await visits.appendChunk(meera, rec.id, part, 1, clip("b"), 5000);

    const after = await visits.removeAudio(meera, rec.id);
    expect(after.audioDeleted).toBe(true);
    expect(await countRows(db, "visitAudioChunks")).toBe(0);
    expect((await visits.get(meera, rec.id))?.audioDeleted).toBe(true);
    await rejectsWith(visits.partBlob(meera, rec.id, part), "audio_deleted");
  });

  it("rejects audio past the one-hour visit limit", async () => {
    const { visits, meera } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), VISIT_LIMIT_MS);
    await rejectsWith(visits.appendChunk(meera, rec.id, part, 1, clip("b"), 1), "too_long");
  });

  it("export lists recording rows and counts chunks, never their bytes", async () => {
    const { db, visits, meera } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), 5000);
    await visits.appendChunk(meera, rec.id, part, 1, clip("b"), 5000);

    const exp = await buildExport(db, meera, new Date(CONSENT));
    expect(exp.records.visitRecordings).toHaveLength(1);
    expect(exp.records.visitRecordings[0]).toMatchObject({ id: rec.id });
    expect(exp.counts.visitRecordings).toBe(1);
    expect(exp.counts.visitAudioChunks).toBe(2);
    expect(exp.records.visitAudioChunks).toEqual([]);
  });

  it("deleting the profile removes its recordings and chunks", async () => {
    const { db, visits, meera } = await setup();
    const rec = await visits.create(meera, "en-IN", CONSENT);
    const part = await visits.startPart(meera, rec.id, PART_MIME, 0);
    await visits.appendChunk(meera, rec.id, part, 0, clip("a"), 5000);
    await visits.appendChunk(meera, rec.id, part, 1, clip("b"), 5000);

    const deletion = new DeletionRepository(db);
    const preview = await deletion.preview({ kind: "profile", profileId: meera });
    expect(preview.counts.visitRecordings).toBe(1);
    expect(preview.counts.visitAudioChunks).toBe(2);
    await deletion.remove(preview, meera);
    expect(await countRows(db, "visitRecordings")).toBe(0);
    expect(await countRows(db, "visitAudioChunks")).toBe(0);
  });
});
