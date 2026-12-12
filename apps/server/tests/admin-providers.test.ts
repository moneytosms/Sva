import { randomBytes } from "node:crypto";
import { AdminProviderRoute, AdminProviderRoutesResponse } from "@sva/contracts";
import {
  auditLog,
  providerCredentials,
  providerRouteVersions,
  providerRoutes as routeTable,
} from "@sva/db";
import { and, asc, eq, like, sql } from "drizzle-orm";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "../src/app";
import { errorResponse } from "../src/errors";
import { createLogger } from "../src/log";
import { loadKek, open } from "../src/providers/secrets";
import { providerRoutes } from "../src/routes/providers";
import {
  BASE_URL,
  SECRET,
  createTestCtx,
  createTestUser,
  signInTestUser,
  type TestCtx,
} from "./helpers/auth";

const KEK = randomBytes(32).toString("base64");
const KEY = "synthetic-provider-key-0001";

const input = {
  name: "Synthetic intent route",
  kind: "openai_compatible",
  capability: "intent",
  baseUrl: "https://api.example.test/v1",
  model: "synthetic-model",
  upstream: null,
  limits: { timeoutMs: 5000, maxPayloadBytes: 10000, maxConcurrent: 1 },
  policy: {
    retention: "none",
    retentionDays: null,
    training: "no",
    region: null,
    audienceCleared: false,
    reviewedOn: "2026-01-01",
  },
  monthlyBudgetPaise: 100,
};

const errorOf = async (r: Response) =>
  ((await r.json()) as { error: { code: string; message: string } }).error;

describe.skipIf(!BASE_URL)("admin provider routes", () => {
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
    t.app.request(`/api/v1/admin/providers${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        "content-type": "application/json",
      },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });

  const create = async (over: Record<string, unknown> = {}) => {
    const r = await call("POST", "", adminTok, { ...input, ...over });
    expect(r.status).toBe(200);
    return AdminProviderRoute.parse(await r.json());
  };
  const act = (id: string, action: string, toVersion: number | null = null) =>
    call("POST", `/${id}/action`, adminTok, { action, toVersion });
  // Probe execution belongs to another ticket; tests write its result directly.
  const passProbe = (id: string) =>
    t.db
      .update(routeTable)
      .set({ lastProbeAt: new Date(), lastProbeOk: true, lastProbeCode: "ok" })
      .where(eq(routeTable.id, id));
  const auditsFor = (id: string) =>
    t.db
      .select()
      .from(auditLog)
      .where(eq(auditLog.resourceId, id))
      .orderBy(asc(auditLog.at), asc(auditLog.id));
  const rowOf = async (id: string) =>
    (await t.db.select().from(routeTable).where(eq(routeTable.id, id)))[0]!;

  const someId = "0190a000-0000-7000-8000-000000000000";
  const every: [string, string, unknown?][] = [
    ["GET", ""],
    ["POST", "", input],
    ["PATCH", `/${someId}`, { model: "other" }],
    ["PUT", `/${someId}/credential`, { key: KEY }],
    ["POST", `/${someId}/action`, { action: "enable", toVersion: null }],
  ];

  beforeAll(async () => {
    t = await createTestCtx();
    // Read once by getEnv() on the first request that needs it.
    vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
    vi.stubEnv(
      "SVA_PROVIDER_HOSTS",
      "api.example.test/v1 second.example.test/v1",
    );
    vi.stubEnv("SVA_PROVIDER_KEK", KEK);
    adminId = await createTestUser(t.db, {
      email: "admin1@example.test",
      role: "admin",
    });
    await createTestUser(t.db, { email: "user1@example.test" });
    adminTok = await signInTestUser(t, "admin1@example.test");
    userTok = await signInTestUser(t, "user1@example.test");
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await t?.close();
  });

  it("signed out gets 401 and a non-admin gets 404 on every route", async () => {
    for (const [method, path, payload] of every) {
      const out = await call(method, path, undefined, payload);
      expect(out.status, `${method} ${path}`).toBe(401);
      const user = await call(method, path, userTok, payload);
      expect(user.status, `${method} ${path}`).toBe(404);
      expect((await errorOf(user)).code).toBe("NOT_FOUND");
    }
    expect(await t.db.select().from(routeTable)).toHaveLength(0);
  });

  it("create refuses unapproved destinations and writes nothing", async () => {
    const cases: [string, string | null][] = [
      ["http://api.example.test/v1", null],
      ["https://other.example.test/v1", "host_not_approved"],
      ["https://api.example.test/v2", "path_not_approved"],
      ["https://127.0.0.1/v1", "ip_literal"],
    ];
    for (const [baseUrl, reason] of cases) {
      const r = await call("POST", "", adminTok, { ...input, baseUrl });
      expect(r.status, baseUrl).toBe(400);
      const e = await errorOf(r);
      expect(e.code).toBe("INVALID_INPUT");
      if (reason) expect(e.message).toBe(reason);
      expect(e.message).not.toContain("example.test");
    }
    expect(await t.db.select().from(routeTable)).toHaveLength(0);
    expect(await t.db.select().from(providerRouteVersions)).toHaveLength(0);
    expect(
      await t.db
        .select()
        .from(auditLog)
        .where(like(auditLog.action, "admin.provider%")),
    ).toHaveLength(0);
  });

  it("create is disabled at version 1 with a snapshot and one audit row", async () => {
    const route = await create();
    expect(route).toMatchObject({
      status: "disabled",
      version: 1,
      hasCredential: false,
      lastProbe: null,
    });
    const versions = await t.db
      .select()
      .from(providerRouteVersions)
      .where(eq(providerRouteVersions.routeId, route.id));
    expect(versions).toHaveLength(1);
    expect(versions[0]!.snapshot).toEqual(input);
    const audits = await auditsFor(route.id);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      action: "admin.provider_create",
      actorUserId: adminId,
      resourceType: "provider_route",
    });
  });

  it("a failed audit write rolls back every kind of change", async () => {
    const route = await create();
    const counts = async () => [
      (await t.db.select().from(routeTable)).length,
      (await t.db.select().from(providerRouteVersions)).length,
      (await t.db.select().from(providerCredentials)).length,
    ];
    const before = await counts();
    await t.db.execute(
      sql`create function fail_audit() returns trigger language plpgsql as $$ begin raise exception 'forced'; end $$`,
    );
    await t.db.execute(
      sql`create trigger fail_audit before insert on audit_log for each row execute function fail_audit()`,
    );
    try {
      for (const r of [
        await call("POST", "", adminTok, input),
        await call("PATCH", `/${route.id}`, adminTok, { model: "other" }),
        await call("PUT", `/${route.id}/credential`, adminTok, { key: KEY }),
        await act(route.id, "disable"),
      ]) {
        expect(r.status).toBe(500);
        expect(await r.text()).not.toContain(KEY);
      }
    } finally {
      await t.db.execute(sql`drop trigger fail_audit on audit_log`);
    }
    expect(await counts()).toEqual(before);
    expect(await rowOf(route.id)).toMatchObject({
      model: input.model,
      version: 1,
      credentialId: null,
    });
  });

  it("credential PUT stores only ciphertext and no response carries it", async () => {
    const route = await create();
    const put = await call("PUT", `/${route.id}/credential`, adminTok, {
      key: KEY,
    });
    expect(put.status).toBe(204);
    expect(await put.text()).toBe("");

    const { credentialId } = await rowOf(route.id);
    const sealed = async () =>
      (
        await t.db
          .select()
          .from(providerCredentials)
          .where(eq(providerCredentials.id, credentialId!))
      )[0]!;
    const first = await sealed();
    expect(open(first, loadKek(KEK)!)).toBe(KEY);
    expect(first.ciphertext.includes(Buffer.from(KEY))).toBe(false);

    await passProbe(route.id);
    const next = `${KEY}-rotated`;
    expect(
      (await call("PUT", `/${route.id}/credential`, adminTok, { key: next }))
        .status,
    ).toBe(204);
    expect((await rowOf(route.id)).credentialId).toBe(credentialId);
    // The old probe says nothing about the new key.
    expect((await rowOf(route.id)).lastProbeOk).toBeNull();
    const second = await sealed();
    expect(open(second, loadKek(KEK)!)).toBe(next);
    expect(second.rotatedAt).not.toBeNull();

    const list = await call("GET", "", adminTok);
    expect(list.status).toBe(200);
    expect(list.headers.get("cache-control")).toBe("no-store");
    const text = await list.text();
    const body = AdminProviderRoutesResponse.parse(JSON.parse(text));
    expect(body.routes.find((r) => r.id === route.id)?.hasCredential).toBe(true);
    for (const word of [KEY, "ciphertext", '"iv"', '"tag"', "credentialId"]) {
      expect(text).not.toContain(word);
    }
    for (const enc of ["base64", "hex"] as const) {
      expect(text).not.toContain(second.ciphertext.toString(enc));
    }

    const audits = await auditsFor(route.id);
    expect(audits.map((a) => a.action)).toEqual([
      "admin.provider_create",
      "admin.provider_credential_rotate",
      "admin.provider_credential_rotate",
    ]);
    expect(JSON.stringify(audits.map((a) => a.meta))).not.toContain(KEY);
    expect(t.logs.join("\n")).not.toContain(KEY);
  });

  it("rejected credential bodies never echo the key, and PUT is rate limited", async () => {
    const route = await create();
    // The limiter is per admin and earlier tests used it, so use a second admin.
    await createTestUser(t.db, {
      email: "admin2@example.test",
      role: "admin",
    });
    const tok = await signInTestUser(t, "admin2@example.test");
    const put = (path: string, payload: unknown) =>
      call("PUT", `${path}/credential`, tok, payload);
    const bad = [
      await put(`/${route.id}`, { key: KEY, extra: 1 }),
      await put(`/${route.id}`, { key: `${KEY}\n` }),
      await put(`/${someId}`, { key: KEY }),
      await put("/not-a-uuid", { key: KEY }),
    ];
    expect(bad.map((r) => r.status)).toEqual([400, 400, 404, 404]);
    for (const r of bad) expect(await r.text()).not.toContain(KEY);
    expect((await put(`/${route.id}`, { key: KEY })).status).toBe(204);
    const limited = await put(`/${route.id}`, { key: KEY });
    expect(limited.status).toBe(429);
    expect(await limited.text()).not.toContain(KEY);
  });

  it("enable needs a credential, a passing probe and a reviewed policy", async () => {
    const route = await create({
      policy: { ...input.policy, reviewedOn: null },
    });
    await passProbe(route.id);
    const noKey = await act(route.id, "enable");
    expect(noKey.status).toBe(409);
    expect((await errorOf(noKey)).code).toBe("CONFLICT");

    await createTestUser(t.db, {
      email: "admin3@example.test",
      role: "admin",
    });
    const tok = await signInTestUser(t, "admin3@example.test");
    await call("PUT", `/${route.id}/credential`, tok, { key: KEY });
    expect((await act(route.id, "enable")).status).toBe(409); // no probe
    await passProbe(route.id);
    expect((await act(route.id, "enable")).status).toBe(409); // not reviewed

    const patched = await call("PATCH", `/${route.id}`, adminTok, {
      policy: input.policy,
    });
    expect(patched.status).toBe(200);
    // The earlier probe was for version 1.
    expect((await act(route.id, "enable")).status).toBe(409);
    await t.db
      .update(routeTable)
      .set({ lastProbeAt: new Date(), lastProbeOk: false })
      .where(eq(routeTable.id, route.id));
    expect((await act(route.id, "enable")).status).toBe(409);

    await passProbe(route.id);
    const on = await act(route.id, "enable");
    expect(on.status).toBe(200);
    expect(AdminProviderRoute.parse(await on.json())).toMatchObject({
      status: "enabled",
      version: 2,
    });

    const changed = await call("PATCH", `/${route.id}`, adminTok, {
      model: "synthetic-model-2",
    });
    expect(AdminProviderRoute.parse(await changed.json())).toMatchObject({
      status: "disabled",
      version: 3,
      model: "synthetic-model-2",
      lastProbe: null,
    });

    await passProbe(route.id);
    await act(route.id, "enable");
    // Replacing the key of an enabled route disables it until probed again.
    await call("PUT", `/${route.id}/credential`, tok, { key: KEY });
    expect(await rowOf(route.id)).toMatchObject({
      status: "disabled",
      lastProbeOk: null,
    });
    await passProbe(route.id);
    await act(route.id, "enable");
    const off = await act(route.id, "disable");
    expect(AdminProviderRoute.parse(await off.json()).status).toBe("disabled");

    expect((await auditsFor(route.id)).map((a) => a.action)).toEqual([
      "admin.provider_create",
      "admin.provider_credential_rotate",
      "admin.provider_update",
      "admin.provider_enable",
      "admin.provider_update",
      "admin.provider_enable",
      "admin.provider_credential_rotate",
      "admin.provider_enable",
      "admin.provider_disable",
    ]);
  });

  it("PATCH refuses an unapproved destination and leaves the route", async () => {
    const route = await create();
    const r = await call("PATCH", `/${route.id}`, adminTok, {
      baseUrl: "https://other.example.test/v1",
    });
    expect(r.status).toBe(400);
    expect((await errorOf(r)).message).toBe("host_not_approved");
    expect(await rowOf(route.id)).toMatchObject({
      baseUrl: input.baseUrl,
      version: 1,
    });
  });

  it("rollback restores the snapshot as a new disabled version", async () => {
    const route = await create();
    await call("PATCH", `/${route.id}`, adminTok, {
      name: "Changed",
      model: "changed-model",
      upstream: "changed-upstream",
      monthlyBudgetPaise: 500,
    });
    await passProbe(route.id);
    const r = await act(route.id, "rollback", 1);
    expect(r.status).toBe(200);
    expect(AdminProviderRoute.parse(await r.json())).toMatchObject({
      name: input.name,
      model: input.model,
      upstream: null,
      monthlyBudgetPaise: 100,
      status: "disabled",
      version: 3,
      lastProbe: null,
    });
    expect((await act(route.id, "rollback", 99)).status).toBe(404);
    expect((await act(route.id, "rollback")).status).toBe(400);
    const audits = await auditsFor(route.id);
    expect(audits.at(-1)).toMatchObject({
      action: "admin.provider_rollback",
      meta: { version: 3, toVersion: 1 },
    });
  });

  it("a new host or kind drops the stored key, by PATCH or rollback", async () => {
    await createTestUser(t.db, {
      email: "admin4@example.test",
      role: "admin",
    });
    const tok = await signInTestUser(t, "admin4@example.test");
    const keyed = async (id: string) => {
      const put = await call("PUT", `/${id}/credential`, tok, { key: KEY });
      expect(put.status).toBe(204);
      await call("PATCH", `/${id}`, adminTok, { policy: input.policy });
      await passProbe(id);
      expect((await act(id, "enable")).status).toBe(200);
      return (await rowOf(id)).credentialId!;
    };
    const dropped = async (r: Response, id: string, credentialId: string) => {
      expect(r.status).toBe(200);
      expect(AdminProviderRoute.parse(await r.json())).toMatchObject({
        hasCredential: false,
        credentialRotatedAt: null,
        status: "disabled",
        lastProbe: null,
        policy: { reviewedOn: null },
      });
      expect((await rowOf(id)).credentialId).toBeNull();
      expect(
        await t.db
          .select()
          .from(providerCredentials)
          .where(eq(providerCredentials.id, credentialId)),
      ).toHaveLength(0);
      expect((await auditsFor(id)).at(-1)!.meta).toMatchObject({
        credentialDropped: true,
      });
    };
    const second = "https://second.example.test/v1";

    for (const change of [{ baseUrl: second }, { kind: "groq" }]) {
      const route = await create();
      const credentialId = await keyed(route.id);
      // Same host and kind keep the key.
      const same = await call("PATCH", `/${route.id}`, adminTok, {
        baseUrl: `${input.baseUrl}/chat`,
        model: "synthetic-model-2",
      });
      expect(AdminProviderRoute.parse(await same.json()).hasCredential).toBe(
        true,
      );
      await dropped(
        await call("PATCH", `/${route.id}`, adminTok, change),
        route.id,
        credentialId,
      );
    }

    for (const change of [{ baseUrl: second }, { kind: "groq" }]) {
      const route = await create();
      await call("PATCH", `/${route.id}`, adminTok, change);
      const credentialId = await keyed(route.id);
      await dropped(await act(route.id, "rollback", 1), route.id, credentialId);
    }
  });

  it("rollback refuses a destination that is no longer approved", async () => {
    const route = await create();
    await call("PATCH", `/${route.id}`, adminTok, { model: "changed-model" });
    // Stands in for the operator removing a host after version 1 was saved.
    await t.db
      .update(providerRouteVersions)
      .set({
        snapshot: { ...input, baseUrl: "https://gone.example.test/v1" },
      })
      .where(
        and(
          eq(providerRouteVersions.routeId, route.id),
          eq(providerRouteVersions.version, 1),
        ),
      );
    const r = await act(route.id, "rollback", 1);
    expect(r.status).toBe(400);
    expect((await errorOf(r)).message).toBe("host_not_approved");
    expect(await rowOf(route.id)).toMatchObject({
      baseUrl: input.baseUrl,
      model: "changed-model",
      version: 2,
    });
  });

  it("without a KEK the credential is refused and nothing is stored", async () => {
    const route = await create();
    const app = new Hono<AppEnv>();
    app.use("*", async (c, next) => {
      c.set("requestId", crypto.randomUUID());
      const role = c.req.header("x-test-role") === "admin" ? "admin" : "user";
      c.set("user", {
        id: adminId,
        email: "admin1@example.test",
        name: null,
        role,
        locale: null,
        timezone: null,
      });
      await next();
    });
    app.route(
      "/",
      providerRoutes(
        { db: t.db, logger: createLogger(() => {}) },
        SECRET,
        () => ({}),
      ),
    );
    app.onError((err, c) => errorResponse(c, err, c.get("requestId")));
    // This router guards itself, without the other admin routes mounted.
    expect((await app.request("/admin/providers")).status).toBe(404);

    const before = (await t.db.select().from(providerCredentials)).length;
    const r = await app.request(`/admin/providers/${route.id}/credential`, {
      method: "PUT",
      headers: { "x-test-role": "admin", "content-type": "application/json" },
      body: JSON.stringify({ key: KEY }),
    });
    expect(r.status).toBe(503);
    expect(await r.text()).not.toContain(KEY);
    expect(await t.db.select().from(providerCredentials)).toHaveLength(before);
    expect((await rowOf(route.id)).credentialId).toBeNull();
  });
});
