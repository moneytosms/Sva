import { auditLog, bloodRequests, user } from "@sva/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "../src/auth/middleware";

// Forces the audit write to fail so the mutation must roll back with it.
const gate = vi.hoisted(() => ({ fail: false }));
vi.mock("../src/audit", async (orig) => {
  const m = await orig<typeof import("../src/audit")>();
  return {
    ...m,
    audit: (...a: Parameters<typeof m.audit>) => {
      if (gate.fail) throw new Error("audit down");
      return m.audit(...a);
    },
  };
});

import { close, createRequest } from "../src/services/blood";
import { BASE_URL, createTestCtx, createTestUser, type TestCtx } from "./helpers/auth";

const NOW = new Date("2026-12-11T06:30:00Z");

describe.skipIf(!BASE_URL)("blood request audit atomicity", () => {
  let t: TestCtx;
  let u: AuthUser;
  const body = { bloodGroup: "O+", component: "whole_blood", units: 1, hospital: "Synthetic Hospital", district: "ernakulam", neededBy: new Date(NOW.getTime() + 10 * 3_600_000).toISOString(), neverPayAcknowledged: true } as const;

  beforeAll(async () => {
    t = await createTestCtx();
    const id = await createTestUser(t.db);
    await t.db.update(user).set({ phone: "+919000000001" }).where(eq(user.id, id));
    u = { id, email: "x@example.test", name: null, role: "user", locale: null, timezone: null };
  });
  afterAll(() => t?.close());

  it("a failing audit write rolls back create and close", async () => {
    gate.fail = true;
    await expect(t.db.transaction((tx) => createRequest(tx, { user: u }, body, NOW))).rejects.toThrow("audit down");
    expect(await t.db.select().from(bloodRequests)).toHaveLength(0);

    gate.fail = false;
    const r = await t.db.transaction((tx) => createRequest(tx, { user: u }, body, NOW));
    gate.fail = true;
    await expect(t.db.transaction((tx) => close(tx, { user: u }, r.id, false, NOW))).rejects.toThrow("audit down");
    gate.fail = false;
    expect((await t.db.select().from(bloodRequests).where(eq(bloodRequests.id, r.id)))[0]!.status).toBe("open");
    expect((await t.db.select().from(auditLog).where(eq(auditLog.action, "blood_request.close"))).length).toBe(0);
  });
});
