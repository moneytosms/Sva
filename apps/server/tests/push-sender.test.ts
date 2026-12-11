import { pushSubscriptions } from "@sva/db";
import { eq } from "drizzle-orm";
import {
  generateVAPIDKeys,
  WebPushError,
  type sendNotification,
} from "web-push";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadEnv, type ServerEnv } from "../src/env";
import { createLogger } from "../src/log";
import { createPushChannel, isAllowedPushEndpoint } from "../src/notify/push";
import { renderTemplate } from "../src/notify/templates";
import type { RenderedMessage } from "../src/notify/types";
import {
  BASE_URL,
  SECRET,
  createTestCtx,
  createTestUser,
  type TestCtx,
} from "./helpers/auth";

const vapid = generateVAPIDKeys();
const DB_URL = BASE_URL ?? "postgres://sva:sva@127.0.0.1:5433/unused";
const withVapid = (): ServerEnv =>
  loadEnv({
    DATABASE_URL: DB_URL,
    BETTER_AUTH_SECRET: SECRET,
    VAPID_PUBLIC_KEY: vapid.publicKey,
    VAPID_PRIVATE_KEY: vapid.privateKey,
    VAPID_SUBJECT: "mailto:ops@example.test",
  });
const noVapid = (): ServerEnv =>
  loadEnv({ DATABASE_URL: DB_URL, BETTER_AUTH_SECRET: SECRET });

const msg = (over: Partial<RenderedMessage> = {}): RenderedMessage => ({
  id: "00000000-0000-0000-0000-000000000000",
  params: {},
  template: "generic_update",
  title: "Meera",
  body: "Metformin 08:00",
  priority: 1,
  ...over,
});

const ok: typeof sendNotification = async () => ({
  statusCode: 201,
  body: "",
  headers: {},
});
// web-push's constructor takes (message, statusCode, headers, body, endpoint) at runtime.
const WpeCtor = WebPushError as unknown as new (
  m: string,
  s: number,
  h: object,
  b: string,
  e: string,
) => WebPushError;
const wpe = (status: number) => new WpeCtor("push failed", status, {}, "", "x");

describe("isAllowedPushEndpoint", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/x",
    "https://updates.push.services.mozilla.com/wpush/v2/x",
    "https://web.push.apple.com/x",
    "https://wns2-par02p.notify.windows.com/w/?token=x",
  ])("accepts %s", (u) => {
    expect(isAllowedPushEndpoint(u)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/x",
    "https://127.0.0.1/x",
    "https://[::1]/x",
    "https://localhost/x",
    "https://internal.svc/x",
    "https://evilpush.apple.com/x",
    "https://fcm.googleapis.com.evil.test/x",
    "https://fcm.googleapis.com:8443/x",
    "https://fcm.googleapis.com/" +
      "a".repeat(2049 - "https://fcm.googleapis.com/".length),
  ])("rejects %s", (u) => {
    expect(isAllowedPushEndpoint(u)).toBe(false);
  });
});

describe.skipIf(!BASE_URL)("push sender", () => {
  let t: TestCtx;
  const endpointFor = () =>
    `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;

  async function subscribe(
    userId: string,
    endpoint = endpointFor(),
  ): Promise<string> {
    const [row] = await t.db
      .insert(pushSubscriptions)
      .values({
        userId,
        endpoint,
        p256dh: "B".repeat(87),
        auth: "A".repeat(22),
        platform: "android",
      })
      .returning({ id: pushSubscriptions.id });
    return row!.id;
  }

  beforeAll(async () => {
    t = await createTestCtx();
  });
  afterAll(() => t?.close());

  it("reports push_not_configured and sends nothing when VAPID is unset", async () => {
    const userId = await createTestUser(t.db);
    await subscribe(userId);
    const send = vi.fn(ok);
    const ch = createPushChannel({
      db: t.db,
      env: noVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    expect(r).toEqual({
      ok: false,
      retryable: false,
      reason: "push_not_configured",
    });
    expect(send).not.toHaveBeenCalled();
  });

  it("reports not_linked when the user has no subscriptions", async () => {
    const userId = await createTestUser(t.db);
    const send = vi.fn(ok);
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    expect(r).toEqual({ ok: false, retryable: false, reason: "not_linked" });
    expect(send).not.toHaveBeenCalled();
  });

  it("sends only the generic payload with VAPID options", async () => {
    const userId = await createTestUser(t.db);
    const endpoint = endpointFor();
    await subscribe(userId, endpoint);
    const send = vi.fn(ok);
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg({ priority: 0 }), {
      recipientUserId: userId,
      locale: "en",
    });
    expect(r).toEqual({ ok: true });
    expect(send).toHaveBeenCalledTimes(1);
    const [sub, payload, options] = send.mock.calls[0]!;
    expect(sub).toEqual({
      endpoint,
      keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) },
    });
    expect(payload).toBe(
      JSON.stringify({
        v: 1,
        title: "Sva",
        body: "Sva: you have an update.",
        url: "/",
      }),
    );
    expect(payload).not.toContain("Meera");
    expect(payload).not.toContain("Metformin");
    const tpl = renderTemplate("generic_update", "en", {});
    expect(payload).toBe(
      JSON.stringify({ v: 1, title: tpl.title, body: tpl.body, url: "/" }),
    );
    expect(options).toMatchObject({
      vapidDetails: {
        subject: "mailto:ops@example.test",
        publicKey: vapid.publicKey,
        privateKey: vapid.privateKey,
      },
      TTL: 3600,
      urgency: "high",
    });
  });

  it("uses normal urgency for non-zero priority", async () => {
    const userId = await createTestUser(t.db);
    await subscribe(userId);
    const send = vi.fn(ok);
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    await ch.send(msg({ priority: 1 }), {
      recipientUserId: userId,
      locale: "en",
    });
    expect(send.mock.calls[0]![2]).toMatchObject({
      urgency: "normal",
      TTL: 3600,
    });
  });

  it("deletes the row on 410 and reports not_linked", async () => {
    const userId = await createTestUser(t.db);
    const id = await subscribe(userId);
    const send = vi.fn(async () => {
      throw wpe(410);
    });
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    expect(r).toEqual({ ok: false, retryable: false, reason: "not_linked" });
    expect(
      await t.db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.id, id)),
    ).toEqual([]);
  });

  it("deletes the row on 404 and reports not_linked", async () => {
    const userId = await createTestUser(t.db);
    const id = await subscribe(userId);
    const send = vi.fn(async () => {
      throw wpe(404);
    });
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    expect(r).toEqual({ ok: false, retryable: false, reason: "not_linked" });
    expect(
      await t.db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.id, id)),
    ).toEqual([]);
  });

  it.each([429, 503])("retries on %i and keeps the row", async (status) => {
    const userId = await createTestUser(t.db);
    const id = await subscribe(userId);
    const send = vi.fn(async () => {
      throw wpe(status);
    });
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    expect(r).toEqual({ ok: false, retryable: true, reason: "provider_error" });
    expect(
      await t.db
        .select()
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.id, id)),
    ).toHaveLength(1);
  });

  it("treats a network failure as retryable", async () => {
    const userId = await createTestUser(t.db);
    await subscribe(userId);
    const send = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger(() => {}),
      send: send as unknown as typeof sendNotification,
    });
    const r = await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    expect(r).toEqual({ ok: false, retryable: true, reason: "provider_error" });
  });

  it("never logs the endpoint, keys or payload", async () => {
    const userId = await createTestUser(t.db);
    const endpoint = endpointFor();
    await subscribe(userId, endpoint);
    const lines: string[] = [];
    const send = vi.fn(async () => {
      throw wpe(503);
    });
    const ch = createPushChannel({
      db: t.db,
      env: withVapid(),
      logger: createLogger((l) => lines.push(l), "debug"),
      send: send as unknown as typeof sendNotification,
    });
    await ch.send(msg(), { recipientUserId: userId, locale: "en" });
    const all = lines.join("\n");
    expect(all).not.toContain(endpoint);
    expect(all).not.toContain("B".repeat(87));
    expect(all).not.toContain("A".repeat(22));
    expect(all).not.toContain("Sva: you have an update.");
    expect(all).not.toContain(userId);
  });
});
