import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Report1930Input, reportReadoutText } from "../lib/civic/report1930";
import { CivicCardRepository } from "../lib/db/civicCards";
import { DeletionRepository, confirmDeletion } from "../lib/db/deletion";
import { buildExport } from "../lib/db/export";
import { openDb, request, transact } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { SessionManager } from "../lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const [meera, arjun] = TWO_PROFILES;
const now = new Date("2026-12-11T09:00:00Z");
const draft = { amount: " 250 ", transactionId: "TXN-TEST-001", accountHint: "1234" };
let db: IDBDatabase;
let profiles: ProfileRepository;
let cards: CivicCardRepository;

beforeEach(async () => {
  vi.stubGlobal("indexedDB", new IDBFactory());
  db = await openDb();
  profiles = new ProfileRepository(db);
  await seedTwo(profiles);
  await profiles.setActive(meera.id);
  cards = new CivicCardRepository(db, () => now);
});
afterEach(() => {
  db.close();
  vi.unstubAllGlobals();
});

describe("1930 reports", () => {
  it("validates data and reads only filled fields", () => {
    expect(Report1930Input.safeParse({ accountHint: "0123456789" }).success).toBe(false);
    expect(Report1930Input.safeParse({}).success).toBe(false);
    const syntheticCardNumber = Array.from({ length: 4 }, () => "0000").join(" ");
    expect(Report1930Input.safeParse({ notes: `Card number: ${syntheticCardNumber}` }).success).toBe(false);
    expect(Report1930Input.safeParse({ notes: "OTP: 654321" }).success).toBe(false);
    expect(Report1930Input.safeParse({ callerDetails: "+91 90000 00000" }).success).toBe(true);
    expect(reportReadoutText(draft, "en-IN")).toBe("Amount. 250. Transaction ID or UTR. TXN-TEST-001. Account last four digits. 1234.");
  });

  it("saves a stamped local card through the session and includes it in export", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const session = new SessionManager(meera.id);
    const row = await session.commit(session.current(), (id) => cards.save(id, draft));
    expect(row).toMatchObject({ id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-7/), profileId: meera.id, kind: "report_1930", amount: "250", createdAt: now.toISOString(), rev: 1 });
    expect(await cards.get(meera.id, row.id)).toEqual(row);
    expect((await buildExport(db, meera.id, now)).records.civicCards).toEqual([row]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("guards every operation and prevents cross-profile access to a known ID", async () => {
    const row = await cards.save(meera.id, draft);
    await profiles.setActive(arjun.id);
    for (const attempt of [
      cards.save(meera.id, draft), cards.list(meera.id), cards.get(meera.id, row.id), cards.remove(meera.id, row.id),
    ]) await expect(attempt).rejects.toThrow("active profile");
    expect(await cards.list(arjun.id)).toEqual([]);
    expect(await cards.get(arjun.id, row.id)).toBeNull();
    await expect(cards.remove(arjun.id, row.id)).rejects.toThrow("profile");
    await profiles.setActive(meera.id);
    await cards.remove(meera.id, row.id);
    expect(await cards.list(meera.id)).toEqual([]);
  });

  it("skips invalid rows and removes cards during profile deletion", async () => {
    const row = await cards.save(meera.id, draft);
    await transact(db, ["civicCards"], "readwrite", (txn) => request(txn.objectStore("civicCards").add({ id: "bad", profileId: meera.id })));
    expect(await cards.list(meera.id)).toEqual([row]);
    const sessions = new SessionManager(meera.id);
    const deletion = new DeletionRepository(db);
    const preview = await deletion.preview({ kind: "profile", profileId: meera.id });
    await confirmDeletion(sessions, sessions.current(), (id) => deletion.remove(preview, id));
    const found = await transact(db, ["civicCards"], "readonly", (txn) => request(txn.objectStore("civicCards").getAll()));
    expect(found).toEqual([]);
  });
});
