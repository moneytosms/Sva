import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { DELETION_STORES, DeletionRepository } from "../lib/db/deletion";
import { DocumentRepository } from "../lib/db/documents";
import { buildExport, EXPORT_STORES } from "../lib/db/export";
import { openDb } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { documents as catalog } from "../lib/i18n/messages/documents";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const [A, B] = TWO_PROFILES.map((p) => p.id);
const NOW = new Date("2026-11-30T04:30:00Z");
const doc = (n: number) => ({
  type: "lab_report" as const,
  docDate: "2026-11-20",
  facility: "Synthetic Lab",
  notes: "ocr text stays",
  blob: new Blob([new Uint8Array(n).fill(9)], { type: "image/jpeg" }),
  mime: "image/jpeg" as const,
  width: 10,
  height: 10,
});
const count = (db: IDBDatabase, store: string) =>
  new Promise<number>((resolve, reject) => {
    const r = db.transaction(store, "readonly").objectStore(store).count();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

async function seed() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  const repo = new DocumentRepository(db, () => NOW);
  await profiles.setActive(A);
  await repo.add(A, doc(11));
  await repo.add(A, doc(12));
  await profiles.setActive(B);
  await repo.add(B, doc(13));
  await profiles.setActive(A);
  return { db, profiles, repo };
}

describe("document wallet in export and deletion (#165)", () => {
  it("both stores are listed for export and deletion", () => {
    expect(EXPORT_STORES.map((s) => s.store)).toEqual(expect.arrayContaining(["documents", "documentBlobs"]));
    expect(DELETION_STORES).toEqual(expect.arrayContaining(["documents", "documentBlobs"]));
  });

  it("export holds metadata and counts, never file bytes, and only this profile's rows", async () => {
    const { db } = await seed();
    const e = await buildExport(db, A, NOW);
    expect(e.counts.documents).toBe(2);
    expect(e.counts.documentBlobs).toBe(2);
    expect(e.records.documents).toHaveLength(2);
    expect(e.records.documentBlobs).toEqual([]);
    for (const d of e.records.documents as { profileId: string; notes: string }[]) {
      expect(d.profileId).toBe(A);
      expect(d.notes).toBe("ocr text stays");
    }
    const text = JSON.stringify(e);
    expect(text).not.toContain('"blob"');
    expect(JSON.parse(text)).toEqual(e);
  });

  it("a profile delete removes both stores' rows for that profile only", async () => {
    const { db, repo, profiles } = await seed();
    const del = new DeletionRepository(db, () => NOW);
    const p = await del.preview({ kind: "profile", profileId: A });
    expect(p.counts.documents).toBe(2);
    expect(p.counts.documentBlobs).toBe(2);
    await del.remove(p, A);
    expect(await count(db, "documents")).toBe(1);
    expect(await count(db, "documentBlobs")).toBe(1);
    await profiles.setActive(B);
    expect((await repo.list(B)).length).toBe(1);
  });

  it("a reset removes every document and blob", async () => {
    const { db } = await seed();
    const del = new DeletionRepository(db, () => NOW);
    await del.remove(await del.preview({ kind: "reset" }), A);
    expect(await count(db, "documents")).toBe(0);
    expect(await count(db, "documentBlobs")).toBe(0);
  });

  it("a consultation delete leaves the wallet alone", async () => {
    const { db } = await seed();
    const del = new DeletionRepository(db, () => NOW);
    await expect(del.preview({ kind: "consultation", profileId: A, consultationId: crypto.randomUUID() })).rejects.toMatchObject({ reason: "not_found" });
    expect(await count(db, "documents")).toBe(3);
  });
});

const WEB = new URL("..", import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });

describe("wallet stays on the device (#165)", () => {
  const files = [...walk(join(WEB, "lib/documents")), ...walk(join(WEB, "components/documents")), join(WEB, "lib/platform/camera.ts"), join(WEB, "lib/db/documents.ts")];

  it("no file in the wallet code can reach the network", () => {
    expect(files.length).toBeGreaterThan(6);
    for (const f of files) expect(readFileSync(f, "utf-8"), f).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|apiUrl|getUserMedia/);
  });

  it("the catalog says the files stay on this device and every ml and hi entry is unreviewed", () => {
    expect(catalog.en["documents.deviceOnly"]).toBe("Stored on this device only");
    for (const l of ["ml", "hi"] as const) for (const v of Object.values(catalog[l])) expect(v.reviewed).toBe(false);
  });
});
