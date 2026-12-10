import { auditLog, pushSubscriptions, user } from "@sva/db";
import { eq, like } from "drizzle-orm";
import { Hono } from "hono";
import { generateVAPIDKeys } from "web-push";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AppEnv } from "../src/app";
import { loadEnv } from "../src/env";
import { errorResponse } from "../src/errors";
import { createLogger } from "../src/log";
import { pushRoutes } from "../src/routes/push";
import {
  BASE_URL,
  ORIGIN,
  SECRET,
  bearer,
  createTestCtx,
  type TestCtx,
} from "./helpers/auth";

const P256DH = "B".repeat(87);
const AUTH = "A".repeat(22);
const JSON_HEADERS = { "content-type": "application/json", origin: ORIGIN };

// A bare app that mounts only the push routes, so VAPID values can be set per test.
function probe(
  t: TestCtx,
  env: () => ReturnType<typeof loadEnv>,
): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  app.onError((err, c) => errorResponse(c, err, "test-request"));
  app.route(
    "/api/v1",
    pushRoutes({ db: t.db, logger: createLogger(() => {}) }, SECRET, env),
  );
  return app;
}

describe.skipIf(!BASE_URL)("push routes", () => {
  let t: TestCtx;
  const tok: Record<string, string> = {};
  const uid: Record<string, string> = {};
  const emailOf = (who: string) => `${who}-push@example.test`;
  const post = (who: string | undefined, body: unknown) =>
    t.app.request("/api/v1/push/subscriptions", {
      method: "POST",
      headers: { ...JSON_HEADERS, ...(who ? bearer(tok[who]!).headers : {}) },
      body: JSON.stringify(body),
    });
  const del = (who: string, id: string) =>
    t.app.request(`/api/v1/push/subscriptions/${id}`, {
      method: "DELETE",
      headers: bearer(tok[who]!).headers,
    });
  const sub = (endpoint: string) => ({
    endpoint,
    keys: { p256dh: P256DH, auth: AUTH },
    platform: "android",
  });
  const ep = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;

  async function signIn(who: string, i: number): Promise<void> {
    const email = emailOf(who);
    const h = {
      "content-type": "application/json",
      origin: ORIGIN,
      "x-forwarded-for": `10.9.0.${i + 1}`,
    };
    const n = t.sent.length;
    const s = await t.app.request("/api/auth/email-otp/send-verification-otp", {
      method: "POST",
      headers: h,
      body: JSON.stringify({ email, type: "sign-in" }),
    });
    expect(s.status).toBe(200);
    await new Promise((r) => setTimeout(r, 0));
    const otp = t.sent.slice(n).find((m) => m.email === email)!.code;
    const res = await t.app.request("/api/auth/sign-in/email-otp", {
      method: "POST",
      headers: h,
      body: JSON.stringify({ email, otp }),
    });
    expect(res.status).toBe(200);
    tok[who] = res.headers.get("set-auth-token")!;
    const [u] = await t.db.select().from(user).where(eq(user.email, email));
    uid[who] = u!.id;
  }

  beforeAll(async () => {
    t = await createTestCtx();
    await signIn("a", 0);
    await signIn("b", 1);
  });
  afterAll(() => t?.close());

  it("public key is NOT_FOUND when VAPID is unset", async () => {
    const app = probe(t, () =>
      loadEnv({ DATABASE_URL: BASE_URL!, BETTER_AUTH_SECRET: SECRET }),
    );
    const res = await app.request("/api/v1/push/public-key");
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("public key is returned when VAPID is set", async () => {
    const keys = generateVAPIDKeys();
    const app = probe(t, () =>
      loadEnv({
        DATABASE_URL: BASE_URL!,
        BETTER_AUTH_SECRET: SECRET,
        VAPID_PUBLIC_KEY: keys.publicKey,
        VAPID_PRIVATE_KEY: keys.privateKey,
        VAPID_SUBJECT: "mailto:ops@example.test",
      }),
    );
    const res = await app.request("/api/v1/push/public-key");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ publicKey: keys.publicKey });
  });

  it("rejects signed-out subscribe with 401", async () => {
    const res = await post(undefined, sub(ep("anon")));
    expect(res.status).toBe(401);
  });

  it("rejects http and non-allowlisted endpoints with 422 and stores nothing", async () => {
    const before = await t.db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, uid.a!));
    expect((await post("a", sub("http://fcm.googleapis.com/x"))).status).toBe(
      422,
    );
    expect((await post("a", sub("https://internal.svc/x"))).status).toBe(422);
    const after = await t.db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, uid.a!));
    expect(after).toHaveLength(before.length);
  });

  it("stores one row per endpoint, re-assigns an endpoint, and caps at five", async () => {
    const r1 = await post("a", sub(ep("e1")));
    expect(r1.status).toBe(201);
    const body = (await r1.json()) as {
      id: string;
      platform: string;
      createdAt: string;
    };
    expect(body).toMatchObject({ platform: "android" });
    expect(Object.keys(body).sort()).toEqual(["createdAt", "id", "platform"]);
    expect((await post("a", sub(ep("e2")))).status).toBe(201);

    // B registers the same endpoint: the row moves to B, still one row.
    expect((await post("b", sub(ep("e1")))).status).toBe(201);
    const e1 = await t.db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, ep("e1")));
    expect(e1).toHaveLength(1);
    expect(e1[0]!.userId).toBe(uid.b);

    // A adds e3..e7: the sixth active row evicts A's oldest (e2).
    for (const n of ["e3", "e4", "e5", "e6", "e7"])
      expect((await post("a", sub(ep(n)))).status).toBe(201);
    const mine = await t.db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, uid.a!));
    expect(mine.map((r) => r.endpoint).sort()).toEqual(
      ["e3", "e4", "e5", "e6", "e7"].map(ep).sort(),
    );
  });

  it("returns NOT_FOUND when another user deletes a row, and deletes for the owner", async () => {
    const [row] = await t.db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, ep("e3")));
    const id = row!.id;
    const other = await del("b", id);
    expect(other.status).toBe(404);
    expect(
      await t.db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.id, id)),
    ).toHaveLength(1);

    const own = await del("a", id);
    expect(own.status).toBe(204);
    expect(
      await t.db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.id, id)),
    ).toEqual([]);
  });

  it("writes audit rows with ids only", async () => {
    const rows = await t.db
      .select()
      .from(auditLog)
      .where(like(auditLog.action, "push.%"));
    const actions = rows.map((r) => r.action);
    expect(actions).toContain("push.subscribe");
    expect(actions).toContain("push.unsubscribe");
    for (const r of rows)
      expect(JSON.stringify(r.meta)).not.toContain("https://");
  });
});
