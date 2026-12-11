import {
  AdminAccountsResponse,
  AdminAuditResponse,
  AdminFeatureFlag,
  AdminFlagsResponse,
  AdminHealthResponse,
  AdminOutboxStatsResponse,
} from "@sva/contracts";
import { auditLog, featureFlags } from "@sva/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BASE_URL,
  ORIGIN,
  createTestCtx,
  createTestUser,
  signInTestUser,
  type TestCtx,
} from "./helpers/auth";

describe.skipIf(!BASE_URL)("admin api", () => {
  let t: TestCtx;
  let adminId: string;
  let adminTok: string;
  let userTok: string;

  const call = (
    method: string,
    path: string,
    token?: string,
    payload?: unknown,
  ) =>
    t.app.request(`/api/v1${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        "content-type": "application/json",
      },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });

  const routes: [string, string, unknown?][] = [
    ["GET", "/admin/accounts"],
    [
      "POST",
      "/admin/invites",
      { email: "invitee@example.test", locale: "en-IN" },
    ],
    ["GET", "/admin/outbox-stats"],
    ["GET", "/admin/health"],
    ["GET", "/admin/audit"],
    ["GET", "/admin/flags"],
    ["PATCH", "/admin/flags", { key: "whatsapp_demo", enabled: true }],
  ];

  beforeAll(async () => {
    t = await createTestCtx();
    adminId = await createTestUser(t.db, {
      email: "admin1@example.test",
      role: "admin",
    });
    await createTestUser(t.db, { email: "user1@example.test" });
    adminTok = await signInTestUser(t, "admin1@example.test");
    userTok = await signInTestUser(t, "user1@example.test");
  });
  afterAll(() => t?.close());

  it("signed out gets 401 on every admin route", async () => {
    for (const [method, path, payload] of routes) {
      const r = await call(method, path, undefined, payload);
      expect(r.status, `${method} ${path}`).toBe(401);
      expect(((await r.json()) as { error: { code: string } }).error.code).toBe(
        "UNAUTHENTICATED",
      );
    }
  });

  it("signed-in non-admin gets 404 on every admin route", async () => {
    for (const [method, path, payload] of routes) {
      const r = await call(method, path, userTok, payload);
      expect(r.status, `${method} ${path}`).toBe(404);
      expect(((await r.json()) as { error: { code: string } }).error.code).toBe(
        "NOT_FOUND",
      );
    }
    expect(t.invites).toHaveLength(0);
  });

  it("admin reads parse against their contracts with no-store", async () => {
    const accounts = await call("GET", "/admin/accounts", adminTok);
    expect(accounts.status).toBe(200);
    expect(accounts.headers.get("cache-control")).toBe("no-store");
    const accountsBody = AdminAccountsResponse.parse(await accounts.json());
    expect(accountsBody.accounts.length).toBeGreaterThanOrEqual(2);
    const item = accountsBody.accounts[0]!;
    expect(Object.keys(item).sort()).toEqual([
      "banned",
      "channels",
      "createdAt",
      "email",
      "id",
      "name",
      "role",
    ]);

    const outbox = await call("GET", "/admin/outbox-stats", adminTok);
    expect(outbox.status).toBe(200);
    const outboxBody = AdminOutboxStatsResponse.parse(await outbox.json());
    expect(Object.keys(outboxBody.byStatus).sort()).toEqual([
      "cancelled",
      "dead",
      "failed",
      "pending",
      "sending",
      "sent",
    ]);
    expect(outboxBody.channels?.whatsappDemo).toBe(false);

    const health = await call("GET", "/admin/health", adminTok);
    expect(health.status).toBe(200);
    expect(health.headers.get("cache-control")).toBe("no-store");
    const healthBody = AdminHealthResponse.parse(await health.json());
    expect(healthBody.db).toBe("ok");
    expect(healthBody.api).toBe("unavailable");

    const audit = await call("GET", "/admin/audit", adminTok);
    expect(audit.status).toBe(200);
    expect(audit.headers.get("cache-control")).toBe("no-store");
    AdminAuditResponse.parse(await audit.json());

    const flags = await call("GET", "/admin/flags", adminTok);
    expect(flags.status).toBe(200);
    expect(flags.headers.get("cache-control")).toBe("no-store");
    const flagsBody = AdminFlagsResponse.parse(await flags.json());
    expect(flagsBody.flags.map((f) => f.key)).toEqual([
      "donor_circle",
      "telegram_bot",
      "whatsapp_demo",
    ]);
  });

  it("accounts and audit never expose sensitive fields", async () => {
    const accountsText = await (
      await call("GET", "/admin/accounts", adminTok)
    ).text();
    for (const word of ["subjects", "telegram_user_id", "chat_id", "ipHash"]) {
      expect(accountsText).not.toContain(word);
    }
    const audit = (await (
      await call("GET", "/admin/audit", adminTok)
    ).json()) as { items: Record<string, unknown>[] };
    for (const row of audit.items) {
      expect(row).not.toHaveProperty("ipHash");
      expect(row).not.toHaveProperty("meta");
      expect(row).not.toHaveProperty("requestId");
    }
  });

  it("flags patch persists and records an audit row in the same change", async () => {
    const r = await call("PATCH", "/admin/flags", adminTok, {
      key: "whatsapp_demo",
      enabled: true,
    });
    expect(r.status).toBe(200);
    expect(AdminFeatureFlag.parse(await r.json()).enabled).toBe(true);

    const [row] = await t.db
      .select()
      .from(featureFlags)
      .where(eq(featureFlags.key, "whatsapp_demo"));
    expect(row).toMatchObject({ enabled: true, updatedBy: adminId });

    const rows = await t.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, "admin.flag_update"));
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows[0]).toMatchObject({
      actorUserId: adminId,
      resourceId: "whatsapp_demo",
    });
  });

  it("flags patch of an unknown key is 404", async () => {
    const r = await call("PATCH", "/admin/flags", adminTok, {
      key: "nope_flag",
      enabled: true,
    });
    expect(r.status).toBe(404);
  });

  it("invites reject a bad email and send nothing", async () => {
    const r = await call("POST", "/admin/invites", adminTok, {
      email: "not-an-email",
      locale: "en-IN",
    });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { error: { code: string } }).error.code).toBe(
      "INVALID_INPUT",
    );
    expect(t.invites).toHaveLength(0);
  });

  it("invites send one sign-in link and audit without the email", async () => {
    const r = await call("POST", "/admin/invites", adminTok, {
      email: "invitee@example.test",
      locale: "ml-IN",
    });
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ sent: true });
    expect(t.invites).toHaveLength(1);
    expect(t.invites[0]!.link.startsWith(ORIGIN)).toBe(true);

    const [row] = await t.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.action, "admin.invite"));
    expect(row).toBeDefined();
    expect(JSON.stringify(row!.meta)).not.toContain("invitee@example.test");
    expect(row!.meta).toEqual({ locale: "ml-IN" });
  });

  it("outbox stats reports all statuses and channel config", async () => {
    const r = await call("GET", "/admin/outbox-stats", adminTok);
    const body = AdminOutboxStatsResponse.parse(await r.json());
    expect(body.byStatus).toMatchObject({
      pending: 0,
      sending: 0,
      sent: 0,
      failed: 0,
      dead: 0,
      cancelled: 0,
    });
    expect(body.channels).toEqual({
      push: false,
      telegram: false,
      whatsappDemo: false,
    });
  });
});
