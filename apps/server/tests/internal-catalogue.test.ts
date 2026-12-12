import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { ProviderCatalogue, ProviderProbeResponse } from "@sva/contracts";
import {
  auditLog,
  providerCredentials,
  providerRoutes as routeTable,
} from "@sva/db";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppEnv } from "../src/app";
import { errorResponse } from "../src/errors";
import { createLogger } from "../src/log";
import { seal } from "../src/providers/secrets";
import { internalRoutes } from "../src/routes/internal";
import {
  BASE_URL,
  SECRET,
  createTestCtx,
  createTestUser,
  signInTestUser,
  type TestCtx,
} from "./helpers/auth";

const KEK = randomBytes(32);
const TOKEN = "synthetic-internal-token-0001";
const KEY = "synthetic-provider-key-0001";
const CATALOGUE = "/internal/v1/provider-catalogue";
const USAGE = "/internal/v1/provider-usage";

it("Caddy exposes no internal path", () => {
  const caddy = readFileSync(
    new URL("../../../deploy/Caddyfile", import.meta.url),
    "utf8",
  );
  expect(caddy).not.toMatch(/\/internal/i);
});

describe.skipIf(!BASE_URL)("internal provider catalogue", () => {
  let t: TestCtx;
  let adminTok: string;
  let userTok: string;

  const bearer = (token?: string): Record<string, string> =>
    token ? { authorization: `Bearer ${token}` } : {};
  const catalogue = (token: string | undefined = TOKEN) =>
    t.app.request(CATALOGUE, { headers: bearer(token) });
  const usage = (payload: unknown, token: string | undefined = TOKEN) =>
    t.app.request(USAGE, {
      method: "POST",
      headers: { ...bearer(token), "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  const probe = (id: string, token = adminTok) =>
    t.app.request(`/api/v1/admin/providers/${id}/probe`, {
      method: "POST",
      headers: bearer(token),
    });
  const payload = async () => {
    const r = await catalogue();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    const body = (await r.json()) as {
      catalogue: unknown;
      secrets: Record<string, unknown>[];
    };
    return {
      catalogue: ProviderCatalogue.parse(body.catalogue),
      secrets: body.secrets,
    };
  };

  async function route(
    over: Partial<typeof routeTable.$inferInsert> = {},
    keyed = true,
  ) {
    let credentialId: string | null = null;
    if (keyed) {
      const [cred] = await t.db
        .insert(providerCredentials)
        .values(seal(KEY, KEK))
        .returning();
      credentialId = cred!.id;
    }
    const [row] = await t.db
      .insert(routeTable)
      .values({
        name: "Synthetic route",
        kind: "openai_compatible",
        capability: "intent",
        baseUrl: "https://api.example.test/v1",
        model: "synthetic-model",
        upstream: null,
        status: "enabled",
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
        credentialId,
        ...over,
      })
      .returning();
    return row!;
  }
  const rowOf = async (id: string) =>
    (await t.db.select().from(routeTable).where(eq(routeTable.id, id)))[0]!;
  const auditsFor = (id: string, action: string) =>
    t.db
      .select()
      .from(auditLog)
      .where(and(eq(auditLog.resourceId, id), eq(auditLog.action, action)));

  beforeAll(async () => {
    t = await createTestCtx();
    // Read once by getEnv() on the first request that needs it.
    vi.stubEnv("BETTER_AUTH_SECRET", SECRET);
    vi.stubEnv("SVA_INTERNAL_TOKEN", TOKEN);
    vi.stubEnv("SVA_PROVIDER_KEK", KEK.toString("base64"));
    vi.stubEnv("SVA_PROVIDER_HOSTS", "api.example.test/v1");
    vi.stubEnv("API_INTERNAL_URL", "http://processing.example.test:8000");
    await createTestUser(t.db, { email: "admin1@example.test", role: "admin" });
    await createTestUser(t.db, { email: "user1@example.test" });
    adminTok = await signInTestUser(t, "admin1@example.test");
    userTok = await signInTestUser(t, "user1@example.test");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  afterAll(async () => {
    vi.unstubAllEnvs();
    await t?.close();
  });

  it("is 404 without the right token, and never under /api", async () => {
    const r = await route();
    const use = { routeId: r.id, version: 1, paise: 5 };
    for (const token of ["", "wrong-token", `${TOKEN}x`, adminTok]) {
      for (const res of [await catalogue(token), await usage(use, token)]) {
        expect(res.status).toBe(404);
        expect(await res.text()).not.toContain(KEY);
      }
    }
    expect((await rowOf(r.id)).spentPaise).toBe(0);
    for (const path of [`/api${CATALOGUE}`, "/api/v1/provider-catalogue"]) {
      expect(
        (await t.app.request(path, { headers: bearer(TOKEN) })).status,
      ).toBe(404);
    }
  });

  it("is 404 when the token env is unset or blank", async () => {
    for (const SVA_INTERNAL_TOKEN of [undefined, "", "  "]) {
      const app = new Hono<AppEnv>();
      app.route(
        "/internal/v1",
        internalRoutes(
          { db: t.db, logger: createLogger(() => {}, "error") },
          () => ({ SVA_INTERNAL_TOKEN, SVA_PROVIDER_KEK: undefined }),
        ),
      );
      app.onError((err, c) => errorResponse(c, err, crypto.randomUUID()));
      for (const headers of [{}, bearer("undefined"), bearer("  ")]) {
        expect((await app.request(CATALOGUE, { headers })).status).toBe(404);
      }
    }
  });

  it("returns only routes with a credential, disabled ones unavailable", async () => {
    const on = await route({
      upstream: "u".repeat(90),
      capability: "extraction",
    });
    const off = await route({ status: "disabled" });
    const bare = await route({ status: "disabled" }, false);
    const spent = await route({
      spentMonth: new Date().toISOString().slice(0, 7),
      spentPaise: 101,
    });
    const lastMonth = await route({ spentMonth: "2000-01", spentPaise: 101 });

    const got = await payload();
    const availability = new Map(
      got.catalogue.routes.map((x) => [x.routeId, x.availability]),
    );
    expect(availability.get(on.id)).toBe("available");
    expect(availability.get(off.id)).toBe("disabled");
    expect(availability.get(spent.id)).toBe("budget_exhausted");
    expect(availability.get(lastMonth.id)).toBe("available");
    expect(availability.has(bare.id)).toBe(false);
    expect(got.secrets.map((s) => s.routeId).sort()).toEqual(
      [...availability.keys()].sort(),
    );
    expect(got.secrets.find((s) => s.routeId === on.id)).toEqual({
      routeId: on.id,
      version: 1,
      baseUrl: on.baseUrl,
      model: on.model,
      upstream: on.upstream,
      kind: on.kind,
      key: KEY,
    });
    expect(got.catalogue.routes.find((x) => x.routeId === on.id)).toMatchObject({
      label: "Synthetic route",
      processors: [
        { name: "api.example.test", role: "model_provider", region: null },
        { name: "u".repeat(60), role: "upstream", region: null },
      ],
    });
    expect(t.logs.join("\n")).not.toContain(KEY);
  });

  it("leaves out a route whose key cannot be opened", async () => {
    const [cred] = await t.db
      .insert(providerCredentials)
      .values(seal(KEY, randomBytes(32)))
      .returning();
    const broken = await route({ credentialId: cred!.id }, false);
    const got = await payload();
    expect(got.catalogue.routes.map((x) => x.routeId)).not.toContain(broken.id);
    expect(got.secrets.map((s) => s.routeId)).not.toContain(broken.id);
  });

  it("withholds the key once a destination is no longer approved", async () => {
    const gone = await route({ baseUrl: "https://removed.example.test/v1" });
    const got = await payload();
    expect(
      got.catalogue.routes.find((x) => x.routeId === gone.id)?.availability,
    ).toBe("policy_blocked");
    expect(got.secrets.map((s) => s.routeId)).not.toContain(gone.id);

    const fake = processing(answer("ok"));
    const res = await probe(gone.id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: false,
      latencyMs: null,
      code: "destination_rejected",
    });
    expect(fake).not.toHaveBeenCalled();
    expect(await rowOf(gone.id)).toMatchObject({
      lastProbeOk: false,
      lastProbeCode: "destination_rejected",
    });
  });

  it("usage over budget flips availability and audits once", async () => {
    const r = await route({ spentMonth: "2000-01", spentPaise: 999 });
    const add = async (paise: number) =>
      expect((await usage({ routeId: r.id, version: 1, paise })).status).toBe(
        204,
      );
    const available = async () =>
      (await payload()).catalogue.routes.find((x) => x.routeId === r.id)
        ?.availability;
    const audits = () => auditsFor(r.id, "system.provider_budget_exhausted");

    await add(100); // a new month starts from zero; at the budget is not over it
    expect(await available()).toBe("available");
    expect(await audits()).toHaveLength(0);
    await add(1);
    await add(7);
    expect(await available()).toBe("budget_exhausted");
    expect(await rowOf(r.id)).toMatchObject({
      status: "enabled",
      spentPaise: 108,
      spentMonth: new Date().toISOString().slice(0, 7),
    });
    expect(await audits()).toHaveLength(1);
    expect((await audits())[0]).toMatchObject({ actorUserId: null });
  });

  it("usage refuses bad bodies and unknown routes", async () => {
    const r = await route();
    for (const bad of [
      {},
      { routeId: r.id, version: 1, paise: -1 },
      { routeId: r.id, version: 1, paise: 1.5 },
      { routeId: r.id, version: 1, paise: 1, extra: 1 },
    ]) {
      expect((await usage(bad)).status).toBe(400);
    }
    const unknown = "0190a000-0000-7000-8000-000000000000";
    expect(
      (await usage({ routeId: unknown, version: 1, paise: 1 })).status,
    ).toBe(404);
    expect((await rowOf(r.id)).spentPaise).toBe(0);
  });

  // The processing service is faked at the network edge; `during` runs while the probe is in flight.
  function processing(reply: () => Response, during?: () => Promise<unknown>) {
    const fake = vi.fn<typeof fetch>(async () => {
      await during?.();
      return reply();
    });
    vi.stubGlobal("fetch", fake);
    return fake;
  }
  const answer = (code: string) => () =>
    Response.json({ ok: code === "ok", latencyMs: 12, code });

  it("probe is admin-only", async () => {
    const r = await route();
    const fake = processing(answer("ok"));
    expect((await probe(r.id, "")).status).toBe(401);
    expect((await probe(r.id, userTok)).status).toBe(404);
    expect(fake).not.toHaveBeenCalled();
  });

  it("probe calls the processing service, stores and audits the result", async () => {
    const r = await route({ status: "disabled" });
    const fake = processing(answer("ok"));
    const res = await probe(r.id);
    expect(res.status).toBe(200);
    expect(ProviderProbeResponse.parse(await res.json())).toEqual({
      ok: true,
      latencyMs: 12,
      code: "ok",
    });
    const [url, init] = fake.mock.calls[0]!;
    expect(String(url)).toBe(
      "http://processing.example.test:8000/v1/routes/probe",
    );
    expect(init?.headers).toMatchObject(bearer(TOKEN));
    expect(JSON.parse(init?.body as string)).toEqual({
      routeId: r.id,
      version: 1,
    });
    expect(await rowOf(r.id)).toMatchObject({
      lastProbeOk: true,
      lastProbeCode: "ok",
      lastProbeLatencyMs: 12,
      status: "disabled",
    });
    const audits = await auditsFor(r.id, "admin.provider_probe");
    expect(audits).toHaveLength(1);
    expect(audits[0]!.meta).toMatchObject({ version: 1, code: "ok" });
  });

  it("probe maps processing codes onto the contract", async () => {
    const r = await route();
    const cases = [
      ["provider_timeout", "timeout"],
      ["external_disabled", "policy_blocked"],
      ["policy_blocked", "policy_blocked"],
      ["auth_failed", "auth_failed"],
      ["provider_unavailable", "provider_error"],
      ["stale_route", "provider_error"],
    ];
    for (const [from, to] of cases) {
      processing(answer(from!));
      const res = await probe(r.id);
      expect(await res.json()).toMatchObject({ ok: false, code: to });
      expect((await rowOf(r.id)).lastProbeCode).toBe(to);
    }
  });

  it("probe records a failure when the processing service does not answer", async () => {
    const r = await route();
    const replies: [() => Response, string][] = [
      [() => new Response("no", { status: 404 }), "provider_error"],
      [() => Response.json({ surprise: true }), "provider_error"],
      [
        () => {
          throw new DOMException("late", "TimeoutError");
        },
        "timeout",
      ],
    ];
    for (const [reply, code] of replies) {
      processing(reply);
      expect(await (await probe(r.id)).json()).toEqual({
        ok: false,
        latencyMs: null,
        code,
      });
      expect((await rowOf(r.id)).lastProbeOk).toBe(false);
    }
  });

  it("a late probe cannot mark a changed route as passed", async () => {
    const changes = [
      { version: 2 },
      // Replacing a key keeps the version.
      { credentialId: null },
    ];
    for (const change of changes) {
      const r = await route();
      processing(answer("ok"), () =>
        t.db.update(routeTable).set(change).where(eq(routeTable.id, r.id)),
      );
      expect((await probe(r.id)).status).toBe(409);
      expect((await rowOf(r.id)).lastProbeOk).toBeNull();
    }
    const r = await route();
    processing(answer("ok"), () =>
      t.db
        .update(providerCredentials)
        .set({ rotatedAt: new Date() })
        .where(eq(providerCredentials.id, r.credentialId!)),
    );
    expect((await probe(r.id)).status).toBe(409);
    expect((await rowOf(r.id)).lastProbeOk).toBeNull();
  });

  it("probe needs a credential", async () => {
    const r = await route({}, false);
    const fake = processing(answer("ok"));
    expect((await probe(r.id)).status).toBe(409);
    expect(fake).not.toHaveBeenCalled();
  });
});
