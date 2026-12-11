import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { safeNext, signInHref } from "../lib/account/returnUrl";
import { openDb } from "../lib/db/idb";
import { DEFAULT_TIMEZONE, ownerOf, planOwnerMigration, type Profile, ProfileRepository, UNCLAIMED, visibleProfiles } from "../lib/db/profiles";

const P = (id: string, createdAt: string, relation: string, dependantOf?: string): Profile => ({
  id, displayName: `N-${id}`, relation, locale: "en-IN", timezone: DEFAULT_TIMEZONE, synthetic: true,
  createdAt, updatedAt: createdAt, schemaVersion: 1, ...(dependantOf ? { dependantOf } : {}),
});
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";

describe("planOwnerMigration", () => {
  it("keeps the Self profile and marks the rest, even when Self is newer", () => {
    const r = planOwnerMigration([P(A, "2026-01-01T00:00:00.000Z", "Mother"), P(B, "2026-02-01T00:00:00.000Z", "Self")]);
    expect(r.ownerId).toBe(B);
    expect(r.unclaimedIds).toEqual([A]);
    expect(r.moved.map((p) => p.id)).toEqual([A]);
  });
  it("recognises older demo relations such as Self (fictional)", () => {
    const r = planOwnerMigration([P(A, "2026-01-01T00:00:00.000Z", "Mother (fictional)"), P(B, "2026-01-01T00:00:00.001Z", "Self (fictional)")]);
    expect(r.ownerId).toBe(B);
  });
  it("falls back to the oldest profile", () => {
    const r = planOwnerMigration([P(B, "2026-02-01T00:00:00.000Z", "Son"), P(A, "2026-01-01T00:00:00.000Z", "Mother"), P(C, "2026-03-01T00:00:00.000Z", "Father")]);
    expect(r.ownerId).toBe(A);
    expect(r.unclaimedIds).toEqual([B, C]);
  });
  it("does nothing for one profile, none, or an install already migrated", () => {
    expect(planOwnerMigration([]).unclaimedIds).toEqual([]);
    expect(planOwnerMigration([P(A, "2026-01-01T00:00:00.000Z", "Self")]).unclaimedIds).toEqual([]);
    const done = [P(A, "2026-01-01T00:00:00.000Z", "Self"), P(B, "2026-01-02T00:00:00.000Z", "Son", UNCLAIMED)];
    expect(planOwnerMigration(done)).toEqual({ ownerId: null, unclaimedIds: [], moved: [] });
  });
});

describe("visibleProfiles", () => {
  const list = [P(A, "2026-01-01T00:00:00.000Z", "Self"), P(B, "2026-01-02T00:00:00.000Z", "Son", "u1"), P(C, "2026-01-03T00:00:00.000Z", "Dad", UNCLAIMED)];
  it("signed out or another account sees only the owner", () => {
    expect(visibleProfiles(list, null).map((p) => p.id)).toEqual([A]);
    expect(visibleProfiles(list, "u2").map((p) => p.id)).toEqual([A]);
  });
  it("the managing account sees its dependants, never unclaimed ones", () => {
    expect(visibleProfiles(list, "u1").map((p) => p.id)).toEqual([A, B]);
    expect(ownerOf(list)?.id).toBe(A);
  });
});

describe("ProfileRepository owner migration and claim", () => {
  const input = (displayName: string, relation: string) => ({ displayName, relation, locale: "en-IN" as const, timezone: DEFAULT_TIMEZONE });
  async function twoLegacy() {
    const db = await openDb(new IDBFactory());
    let n = 0;
    const repo = new ProfileRepository(db, () => new Date(Date.UTC(2026, 0, 1 + n++)));
    await repo.create(input("Asha", "Mother"), A);
    await repo.create(input("Ravi", "Self"), B);
    return repo;
  }

  it("moves non-owners once, keeps every row, and remembers names until dismissed", async () => {
    const repo = await twoLegacy();
    await repo.migrateOwner();
    await repo.migrateOwner();
    const list = await repo.list();
    expect(list).toHaveLength(2);
    expect(list.find((p) => p.id === B)?.dependantOf).toBeUndefined();
    expect(list.find((p) => p.id === A)?.dependantOf).toBe(UNCLAIMED);
    expect(await repo.movedNotice()).toEqual(["Asha"]);
    await repo.dismissMovedNotice();
    expect(await repo.movedNotice()).toEqual([]);
    await repo.migrateOwner();
    expect(await repo.movedNotice()).toEqual([]);
  });

  it("the first account claims unclaimed dependants; a later account claims nothing", async () => {
    const repo = await twoLegacy();
    await repo.migrateOwner();
    expect((await repo.claimUnclaimed("user-1")).map((p) => p.id)).toEqual([A]);
    expect(await repo.claimUnclaimed("user-2")).toEqual([]);
    expect((await repo.get(A))?.dependantOf).toBe("user-1");
  });

  it("creates a dependant, renames and edits relation with validation; old rows still parse", async () => {
    const repo = await twoLegacy();
    const d = await repo.createDependant(input("Kid", "Son"), "user-1");
    expect(d.dependantOf).toBe("user-1");
    expect((await repo.rename(d.id, "Kiddo")).displayName).toBe("Kiddo");
    expect((await repo.setRelation(d.id, "Nurse")).relation).toBe("Nurse");
    await expect(repo.rename(d.id, "  ")).rejects.toThrow();
    await expect(repo.setRelation(d.id, "x".repeat(41))).rejects.toThrow();
    expect((await repo.setDependantOf(d.id, UNCLAIMED)).dependantOf).toBe(UNCLAIMED);
    expect((await repo.get(A))?.dependantOf).toBeUndefined();
  });
});

describe("return URL", () => {
  it("accepts only same-origin relative paths", () => {
    expect(safeNext("/join#code=abc")).toBe("/join#code=abc");
    expect(safeNext("/circle?x=1")).toBe("/circle?x=1");
    for (const bad of [null, "", "circle", "//evil.test", "https://evil.test", "/\\evil.test", "javascript:alert(1)"]) expect(safeNext(bad)).toBeNull();
  });
  it("round-trips the fragment through the sign-in link", () => {
    const href = signInHref("/join#code=a b");
    expect(safeNext(new URL(href, "https://x.test").searchParams.get("next"))).toBe("/join#code=a b");
  });
});
