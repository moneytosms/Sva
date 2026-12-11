import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentRejected, DocumentRepository, type NewDocument, OcrResult, StoredDocument } from "../lib/db/documents";
import { openDb } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { SessionManager, StaleSessionError } from "../lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const [A, B] = TWO_PROFILES.map((p) => p.id);
const NOW = new Date("2026-11-30T04:30:00Z");
const bytes = (n = 8) => new Blob([new Uint8Array(n).fill(7)], { type: "image/jpeg" });
const input = (over: Partial<NewDocument> = {}): NewDocument => ({
  type: "prescription",
  docDate: "2026-11-20",
  facility: "Synthetic Clinic",
  notes: null,
  blob: bytes(),
  mime: "image/jpeg",
  width: 800,
  height: 600,
  ...over,
});
const OCR = {
  engine: "tesseract.js",
  engineVersion: "7.0.0",
  processingPlace: "device",
  languages: ["eng"],
  createdAt: "2026-11-30T04:31:00.000Z",
  lines: [{ id: "6f1c1c0e-8a43-4d4b-9a0f-5d2f0a7d9b11", text: "Tab Metformin 500", box: { x: 0.1, y: 0.2, w: 0.5, h: 0.05 } }],
} satisfies OcrResult;

async function setup() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  await profiles.setActive(A);
  return { db, profiles, repo: new DocumentRepository(db, () => NOW) };
}

const all = (db: IDBDatabase, store: string) =>
  new Promise<unknown[]>((resolve, reject) => {
    const r = db.transaction(store, "readonly").objectStore(store).getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
const put = (db: IDBDatabase, store: string, row: unknown) =>
  new Promise<void>((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    t.objectStore(store).put(row);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
  });

afterEach(() => vi.restoreAllMocks());

describe("document wallet repository (#165)", () => {
  it("adds metadata and bytes together, stamped, with the real byte size", async () => {
    const { db, repo } = await setup();
    const d = await repo.add(A, input({ blob: bytes(21) }));
    expect(d).toMatchObject({ profileId: A, type: "prescription", byteSize: 21, mime: "image/jpeg", ocr: null, rev: 1 });
    const docs = (await all(db, "documents")) as StoredDocument[];
    const blobs = (await all(db, "documentBlobs")) as { id: string; profileId: string; byteSize: number; blob: Blob }[];
    expect(docs.map((x) => x.id)).toEqual([d.id]);
    expect(blobs).toHaveLength(1);
    expect(blobs[0]).toMatchObject({ id: d.id, profileId: A, byteSize: 21 });
    expect(blobs[0].blob.size).toBe(21);
    const back = await repo.blob(A, d.id);
    expect(back?.mime).toBe("image/jpeg");
    expect(back?.blob.size).toBe(21);
  });

  it("lists only the active profile's documents, newest first, and filters by type", async () => {
    const { profiles, repo } = await setup();
    const a1 = await repo.add(A, input({ docDate: "2026-11-01" }));
    const a2 = await repo.add(A, input({ type: "lab_report", docDate: "2026-11-10" }));
    const a3 = await repo.add(A, input({ docDate: null }));
    await profiles.setActive(B);
    const b1 = await repo.add(B, input());
    expect((await repo.list(B)).map((d) => d.id)).toEqual([b1.id]);
    await profiles.setActive(A);
    expect((await repo.list(A)).map((d) => d.id)).toEqual([a2.id, a1.id, a3.id]);
    expect((await repo.list(A, { type: "lab_report" })).map((d) => d.id)).toEqual([a2.id]);
  });

  it("rejects a wrong or inactive profile on every method and writes nothing", async () => {
    const { db, profiles, repo } = await setup();
    const d = await repo.add(A, input());
    await profiles.setActive(B);
    const before = JSON.stringify([await all(db, "documents"), await all(db, "documentBlobs")].map((r) => r.length));
    const calls: Promise<unknown>[] = [
      repo.add(A, input()),
      repo.list(A),
      repo.get(A, d.id),
      repo.blob(A, d.id),
      repo.update(A, d.id, { notes: "x" }),
      repo.attachOcr(A, d.id, OCR),
      repo.remove(A, d.id),
    ];
    for (const c of calls) await expect(c).rejects.toMatchObject({ name: "DocumentRejected", reason: "profile" });
    expect(JSON.stringify([await all(db, "documents"), await all(db, "documentBlobs")].map((r) => r.length))).toBe(before);
    await profiles.setActive(A);
    expect((await repo.get(A, d.id))?.notes).toBeNull();
  });

  it("never returns or removes another profile's document, even by id", async () => {
    const { db, profiles, repo } = await setup();
    const a = await repo.add(A, input());
    await profiles.setActive(B);
    expect(await repo.get(B, a.id)).toBeNull();
    expect(await repo.blob(B, a.id)).toBeNull();
    expect(await repo.remove(B, a.id)).toBe(false);
    await expect(repo.update(B, a.id, { notes: "x" })).rejects.toMatchObject({ reason: "not_found" });
    await expect(repo.attachOcr(B, a.id, OCR)).rejects.toMatchObject({ reason: "not_found" });
    expect(await all(db, "documents")).toHaveLength(1);
    expect(await all(db, "documentBlobs")).toHaveLength(1);
  });

  it("remove deletes the row and the blob, and Cancel (never calling remove) keeps both", async () => {
    const { db, repo } = await setup();
    const keep = await repo.add(A, input());
    const gone = await repo.add(A, input());
    expect(await all(db, "documentBlobs")).toHaveLength(2);
    expect(await repo.remove(A, gone.id)).toBe(true);
    expect((await all(db, "documents")).map((r) => (r as { id: string }).id)).toEqual([keep.id]);
    expect((await all(db, "documentBlobs")).map((r) => (r as { id: string }).id)).toEqual([keep.id]);
    expect(await repo.remove(A, gone.id)).toBe(false);
  });

  it("a quota error on the blob put leaves neither row nor blob", async () => {
    const { db, repo } = await setup();
    const real = IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(function (this: IDBObjectStore, ...a: Parameters<IDBObjectStore["add"]>) {
      if (this.name === "documentBlobs") throw new DOMException("full", "QuotaExceededError");
      return real.apply(this, a);
    });
    await expect(repo.add(A, input())).rejects.toBeInstanceOf(DocumentRejected);
    await expect(repo.add(A, input())).rejects.toMatchObject({ reason: "quota" });
    expect(await all(db, "documents")).toHaveLength(0);
    expect(await all(db, "documentBlobs")).toHaveLength(0);
  });

  it("a quota error on the metadata put leaves neither row nor blob", async () => {
    const { db, repo } = await setup();
    const real = IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype, "add").mockImplementation(function (this: IDBObjectStore, ...a: Parameters<IDBObjectStore["add"]>) {
      if (this.name === "documents") throw new DOMException("full", "QuotaExceededError");
      return real.apply(this, a);
    });
    await expect(repo.add(A, input())).rejects.toMatchObject({ reason: "quota" });
    expect(await all(db, "documents")).toHaveLength(0);
    expect(await all(db, "documentBlobs")).toHaveLength(0);
  });

  it("skips invalid rows on read and never repairs them", async () => {
    const { db, repo } = await setup();
    const ok = await repo.add(A, input());
    const bad = { id: crypto.randomUUID(), profileId: A, type: "selfie", extra: true };
    await put(db, "documents", bad);
    expect((await repo.list(A)).map((d) => d.id)).toEqual([ok.id]);
    expect(await repo.get(A, bad.id)).toBeNull();
    expect((await all(db, "documents")).find((r) => (r as { id: string }).id === bad.id)).toEqual(bad);
  });

  it("validates input: type, calendar date, future date, lengths, mime, dimensions", async () => {
    const { repo } = await setup();
    const bad: Partial<NewDocument>[] = [
      { type: "selfie" as never },
      { docDate: "2026-02-30" },
      { docDate: "2026-12-01" },
      { facility: "x".repeat(201) },
      { notes: "x".repeat(501) },
      { mime: "image/png" as never },
      { width: null, height: null },
      { mime: "application/pdf" },
    ];
    for (const b of bad) await expect(repo.add(A, input(b)), JSON.stringify(b)).rejects.toMatchObject({ reason: "invalid" });
    await expect(repo.add(A, input({ blob: new Blob([]) }))).rejects.toMatchObject({ reason: "invalid" });
    const pdf = await repo.add(A, input({ mime: "application/pdf", width: null, height: null, blob: new Blob([new Uint8Array(5)], { type: "application/pdf" }) }));
    expect(pdf).toMatchObject({ mime: "application/pdf", width: null, height: null });
  });

  it("the document date limit is today in the profile's time zone, not the device's", async () => {
    const { db } = await setup();
    const repo = new DocumentRepository(db, () => new Date("2026-11-29T20:00:00Z"));
    const ok = await repo.add(A, input({ docDate: "2026-11-30" }));
    expect(ok.docDate).toBe("2026-11-30");
    await expect(repo.add(A, input({ docDate: "2026-12-01" }))).rejects.toMatchObject({ reason: "invalid" });
  });

  it("update changes only type, date, facility and notes and bumps the stamp", async () => {
    const { repo } = await setup();
    const d = await repo.add(A, input({ notes: "n" }));
    const u = await repo.update(A, d.id, { type: "bill", facility: null });
    expect(u).toMatchObject({ type: "bill", facility: null, notes: "n", docDate: d.docDate, byteSize: d.byteSize, rev: 2, createdAt: d.createdAt });
    await expect(repo.update(A, d.id, { mime: "application/pdf" } as never)).rejects.toMatchObject({ reason: "invalid" });
    await expect(repo.update(A, d.id, { docDate: "2026-12-25" })).rejects.toMatchObject({ reason: "invalid" });
    expect((await repo.get(A, d.id))?.rev).toBe(2);
  });

  it("attachOcr replaces ocr only; a v7 line id is refused", async () => {
    const { repo } = await setup();
    const d = await repo.add(A, input({ notes: "keep" }));
    const withOcr = await repo.attachOcr(A, d.id, OCR);
    expect(withOcr).toMatchObject({ ocr: OCR, notes: "keep", type: d.type, docDate: d.docDate, rev: 2 });
    const again = await repo.attachOcr(A, d.id, { ...OCR, engineVersion: "7.0.1", lines: [] });
    expect(again.ocr?.engineVersion).toBe("7.0.1");
    const v7 = { ...OCR, lines: [{ ...OCR.lines[0], id: "01890a5d-ac96-774b-bcce-b302099a8057" }] };
    expect(OcrResult.safeParse(v7).success).toBe(false);
    await expect(repo.attachOcr(A, d.id, v7)).rejects.toMatchObject({ reason: "invalid" });
    expect(OcrResult.safeParse({ ...OCR, extra: 1 }).success).toBe(false);
    expect(OcrResult.safeParse({ ...OCR, lines: [{ ...OCR.lines[0], box: { x: 1.2, y: 0, w: 1, h: 1 } }] }).success).toBe(false);
    expect(OcrResult.safeParse({ ...OCR, lines: Array.from({ length: 501 }, () => OCR.lines[0]) }).success).toBe(false);
  });

  it("makes no network request", async () => {
    const { repo } = await setup();
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const d = await repo.add(A, input());
    await repo.list(A);
    await repo.blob(A, d.id);
    await repo.remove(A, d.id);
    expect(f).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("a save prepared before a profile switch is dropped and writes nothing for either profile", async () => {
    const { db, profiles, repo } = await setup();
    const m = new SessionManager(A);
    const s = m.current();
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const saving = m.commit(s, async (pid) => {
      await gate;
      return repo.add(pid, input());
    });
    await profiles.setActive(B);
    m.switchTo(B);
    release();
    await expect(saving).rejects.toBeInstanceOf(StaleSessionError);
    expect(await all(db, "documents")).toHaveLength(0);
    expect(await all(db, "documentBlobs")).toHaveLength(0);
  });
});

describe("document valid-until date (renewals)", () => {
  it("add stores a future validUntil, which is not rejected like docDate", async () => {
    const { repo } = await setup();
    const d = await repo.add(A, input({ validUntil: "2027-06-01" }));
    expect(d.validUntil).toBe("2027-06-01");
    expect((await repo.get(A, d.id))?.validUntil).toBe("2027-06-01");
    await expect(repo.add(A, input({ validUntil: "2027-02-30" }))).rejects.toMatchObject({ reason: "invalid" });
  });

  it("update sets and clears validUntil", async () => {
    const { repo } = await setup();
    const d = await repo.add(A, input());
    expect(d.validUntil).toBeNull();
    expect((await repo.update(A, d.id, { validUntil: "2027-01-15" })).validUntil).toBe("2027-01-15");
    expect((await repo.update(A, d.id, { validUntil: null })).validUntil).toBeNull();
  });

  it("rows saved before validUntil existed still parse", async () => {
    const { repo } = await setup();
    const d = await repo.add(A, input());
    const old: Record<string, unknown> = { ...d };
    delete old.validUntil;
    expect(StoredDocument.safeParse(old).success).toBe(true);
  });
});
