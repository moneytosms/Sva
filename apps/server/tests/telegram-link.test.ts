import { auditLog, telegramLinks, telegramLinkTokens, user } from "@sva/db";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AppEnv } from "../src/app";
import { createAuth } from "../src/auth/betterAuth";
import { attachAuth } from "../src/auth/middleware";
import { loadEnv, telegramConfig } from "../src/env";
import { errorResponse } from "../src/errors";
import { createLogger } from "../src/log";
import { telegramRoutes } from "../src/routes/telegram";
import { createTelegramBot, hashLinkToken } from "../src/telegram/bot";
import { BASE_URL, ORIGIN, SECRET, bearer, createTestCtx, signInTestUser, type TestCtx } from "./helpers/auth";

const CONFIG = {
  token: "123456789:AAHfakeTokenForTestsOnly_1234",
  username: "SvaBotTest",
  webhookSecret: "w".repeat(32),
  mode: "webhook" as const,
};

const JSON_HEADERS = { "content-type": "application/json", origin: ORIGIN };

// A bare app with auth attached but no global config, so each case can choose the Telegram config.
function probe(t: TestCtx, cfg: typeof CONFIG | null) {
  const env = loadEnv({ NODE_ENV: "test", DATABASE_URL: BASE_URL!, BETTER_AUTH_SECRET: SECRET, APP_ORIGIN: ORIGIN });
  const logger = createLogger(() => {});
  const mailer = { sendOtp: async () => {}, sendInvite: async () => {} };
  const app = new Hono<AppEnv>();
  app.use("*", attachAuth(createAuth(t.db, env, mailer, logger), t.db));
  app.onError((err, c) => errorResponse(c, err, "test-request"));
  app.route("/", telegramRoutes({ db: t.db, logger }, SECRET, () => cfg));
  return app;
}

const tokenOf = (deepLink: string): string => new URL(deepLink).searchParams.get("start")!;

const commandUpdate = (text: string, o: { chatId?: number; type?: string; from?: number } = {}) => ({
  update_id: 1,
  message: {
    message_id: 1,
    date: Math.floor(Date.now() / 1000),
    text,
    entities: text.startsWith("/") ? [{ type: "bot_command", offset: 0, length: text.split(" ")[0]!.length }] : undefined,
    chat: { id: o.chatId ?? 900_001, type: o.type ?? "private", first_name: "Tester" },
    from: { id: o.from ?? 900_001, is_bot: false, first_name: "Tester" },
  },
});

describe.skipIf(!BASE_URL)("telegram link", () => {
  let t: TestCtx;
  let tokA: string;
  let tokB: string;
  let uidA: string;
  let uidB: string;
  const NOW = new Date();

  beforeAll(async () => {
    t = await createTestCtx();
    tokA = await signInTestUser(t, "telegram-a@example.test");
    tokB = await signInTestUser(t, "telegram-b@example.test");
    uidA = (await t.db.select().from(user).where(eq(user.email, "telegram-a@example.test")))[0]!.id;
    uidB = (await t.db.select().from(user).where(eq(user.email, "telegram-b@example.test")))[0]!.id;
  });
  afterAll(() => t?.close());

  it("telegramConfig needs a token and username and defaults the mode", () => {
    const base = { TELEGRAM_BOT_TOKEN: CONFIG.token, TELEGRAM_BOT_USERNAME: CONFIG.username };
    expect(telegramConfig({ ...base, TELEGRAM_WEBHOOK_SECRET: CONFIG.webhookSecret })).toMatchObject({ mode: "webhook" });
    expect(telegramConfig(base)).toMatchObject({ mode: "polling", webhookSecret: null });
    expect(telegramConfig({ TELEGRAM_BOT_TOKEN: CONFIG.token })).toBeNull();
    expect(telegramConfig({ TELEGRAM_BOT_USERNAME: CONFIG.username })).toBeNull();
  });

  it("reports not linked and refuses a token when Telegram is unset", async () => {
    const app = probe(t, null);
    const status = await app.request("/api/v1/telegram/link", bearer(tokA));
    expect(status.status).toBe(200);
    expect(await status.json()).toEqual({ linked: false, linkedAt: null, digestTime: "08:00", mutedUntil: null });

    const made = await app.request("/api/v1/telegram/link-token", { method: "POST", headers: { ...JSON_HEADERS, ...bearer(tokA).headers } });
    expect(made.status).toBe(503);
    expect(await made.json()).toMatchObject({ error: { code: "PROVIDER_UNAVAILABLE" } });
  });

  it("stores only the SHA-256 hash of a short single-use token", async () => {
    const app = probe(t, CONFIG);
    const res = await app.request("/api/v1/telegram/link-token", { method: "POST", headers: { ...JSON_HEADERS, ...bearer(tokA).headers } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { deepLink: string; expiresAt: string };
    expect(body.deepLink).toMatch(/^https:\/\/t\.me\/SvaBotTest\?start=[A-Za-z0-9_-]{16,64}$/);
    const token = tokenOf(body.deepLink);
    expect(token.length).toBeLessThanOrEqual(64);
    const ttl = new Date(body.expiresAt).getTime() - Date.now();
    expect(ttl).toBeGreaterThan(9 * 60_000);
    expect(ttl).toBeLessThanOrEqual(10 * 60_000);

    const rows = await t.db.select().from(telegramLinkTokens).where(eq(telegramLinkTokens.userId, uidA));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash.equals(hashLinkToken(token))).toBe(true);
    expect(rows[0]!.tokenHash).toHaveLength(32);
    expect(rows[0]!.usedAt).toBeNull();
    // The plaintext token exists in the reply and nowhere in the row.
    expect(rows[0]!.tokenHash.toString("base64url")).not.toContain(token);
  });

  it("links a private chat once, then refuses the same token and an expired one", async () => {
    const app = probe(t, CONFIG);
    const made = await app.request("/api/v1/telegram/link-token", { method: "POST", headers: { ...JSON_HEADERS, ...bearer(tokA).headers } });
    const token = tokenOf(((await made.json()) as { deepLink: string }).deepLink);

    const replies: string[] = [];
    const bot = createTelegramBot({ db: t.db, logger: createLogger(() => {}) }, CONFIG, {
      now: () => NOW,
      send: async (_id, text) => void replies.push(text),
    });

    await bot.handleUpdate(commandUpdate(`/start ${token}`, { chatId: 7001, from: 7001 }));
    const [link] = await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidA));
    expect(link).toMatchObject({ userId: uidA, telegramUserId: 7001n, chatId: 7001n, unlinkedAt: null });
    expect(link!.linkedAt.getTime()).toBe(NOW.getTime());
    expect(replies.at(-1)).toContain("connected");
    expect(replies.at(-1)).toContain("Telegram receives your messages before Sva does; linking does not allow outside AI services.");
    const used = await t.db.select().from(telegramLinkTokens).where(eq(telegramLinkTokens.tokenHash, hashLinkToken(token)));
    expect(used).toHaveLength(1);
    expect(used[0]!.usedAt?.getTime()).toBe(NOW.getTime());
    const linked = await t.db.select().from(auditLog).where(eq(auditLog.action, "telegram.link"));
    expect(linked.some((row) => row.actorUserId === uidA)).toBe(true);

    // Same token again: already consumed.
    replies.length = 0;
    await bot.handleUpdate(commandUpdate(`/start ${token}`, { chatId: 7001, from: 7001 }));
    expect(replies.at(-1)).toContain("not valid");
    expect(await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidB))).toHaveLength(0);

    // Expired token: inserted directly with a past expiry.
    const expired = "expired-token-for-tests";
    await t.db.insert(telegramLinkTokens).values({
      userId: uidB,
      tokenHash: hashLinkToken(expired),
      expiresAt: new Date(NOW.getTime() - 60_000),
    });
    replies.length = 0;
    await bot.handleUpdate(commandUpdate(`/start ${expired}`, { chatId: 7002, from: 7002 }));
    expect(replies.at(-1)).toContain("not valid");
    expect(await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidB))).toHaveLength(0);

    // A group chat is never linked and gets no reply.
    const groupToken = "group-chat-token-for-tests";
    await t.db.insert(telegramLinkTokens).values({
      userId: uidB,
      tokenHash: hashLinkToken(groupToken),
      expiresAt: new Date(NOW.getTime() + 60_000),
    });
    replies.length = 0;
    await bot.handleUpdate(commandUpdate(`/start ${groupToken}`, { chatId: -1001, type: "group", from: 7003 }));
    expect(replies).toHaveLength(0);
    expect(await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidB))).toHaveLength(0);
  });

  it("refuses to take over an active link held by another account", async () => {
    const app = probe(t, CONFIG);
    const made = await app.request("/api/v1/telegram/link-token", { method: "POST", headers: { ...JSON_HEADERS, ...bearer(tokB).headers } });
    const token = tokenOf(((await made.json()) as { deepLink: string }).deepLink);

    const replies: string[] = [];
    const bot = createTelegramBot({ db: t.db, logger: createLogger(() => {}) }, CONFIG, {
      now: () => NOW,
      send: async (_id, text) => void replies.push(text),
    });
    // 7001 is actively linked to A, and B presents a fresh token from that same Telegram account.
    await bot.handleUpdate(commandUpdate(`/start ${token}`, { chatId: 7001, from: 7001 }));
    expect(replies.at(-1)).toContain("already connected to another Sva account");
    expect(await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidB))).toHaveLength(0);
    const [linkA] = await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidA));
    expect(linkA!.unlinkedAt).toBeNull();
  });

  it("rejects a webhook with no secret or a wrong secret before any processing", async () => {
    const app = probe(t, CONFIG);
    const before = await t.db.select().from(telegramLinkTokens).where(eq(telegramLinkTokens.userId, uidB));

    const missing = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify(commandUpdate("/start webhook-should-not-run")),
    });
    expect(missing.status).toBe(401);
    expect(await missing.json()).toMatchObject({ error: { code: "UNAUTHENTICATED" } });

    const wrong = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: { ...JSON_HEADERS, "x-telegram-bot-api-secret-token": "x".repeat(32) },
      body: JSON.stringify(commandUpdate("/start webhook-should-not-run")),
    });
    expect(wrong.status).toBe(403);
    expect(await wrong.json()).toMatchObject({ error: { code: "FORBIDDEN" } });

    const after = await t.db.select().from(telegramLinkTokens).where(eq(telegramLinkTokens.userId, uidB));
    expect(after).toHaveLength(before.length);
    expect(await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidB))).toHaveLength(0);

    // The right secret is accepted; a plain text update carries no command and changes nothing.
    const ok = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: { ...JSON_HEADERS, "x-telegram-bot-api-secret-token": CONFIG.webhookSecret },
      body: JSON.stringify(commandUpdate("hello")),
    });
    expect(ok.status).toBe(200);
  });

  it("answers 404 on the webhook when Telegram is unset", async () => {
    const app = probe(t, null);
    const res = await app.request("/api/telegram/webhook", {
      method: "POST",
      headers: { ...JSON_HEADERS, "x-telegram-bot-api-secret-token": CONFIG.webhookSecret },
      body: JSON.stringify(commandUpdate("hello")),
    });
    expect(res.status).toBe(404);
  });

  it("unlinks from Settings and from /unlink in Telegram", async () => {
    const app = probe(t, CONFIG);
    const res = await app.request("/api/v1/telegram/link", { method: "DELETE", headers: bearer(tokA).headers });
    expect(res.status).toBe(204);
    const [afterSettings] = await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidA));
    expect(afterSettings!.unlinkedAt?.getTime()).toBeGreaterThan(0);
    const status = await app.request("/api/v1/telegram/link", bearer(tokA));
    expect(await status.json()).toMatchObject({ linked: false, linkedAt: null });
    const unlinkAudit = await t.db.select().from(auditLog).where(eq(auditLog.action, "telegram.unlink"));
    expect(unlinkAudit.some((row) => row.actorUserId === uidA)).toBe(true);

    // A re-link after unlink works and clears the stale unlinked_at.
    const made = await app.request("/api/v1/telegram/link-token", { method: "POST", headers: { ...JSON_HEADERS, ...bearer(tokA).headers } });
    const token = tokenOf(((await made.json()) as { deepLink: string }).deepLink);
    const bot = createTelegramBot({ db: t.db, logger: createLogger(() => {}) }, CONFIG, { now: () => NOW, send: async () => {} });
    await bot.handleUpdate(commandUpdate(`/start ${token}`, { chatId: 7001, from: 7001 }));
    const [relinked] = await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidA));
    expect(relinked!.unlinkedAt).toBeNull();
    expect(await t.db.select().from(telegramLinks).where(eq(telegramLinks.telegramUserId, 7001n))).toHaveLength(1);

    // /unlink from the chat clears it again.
    await bot.handleUpdate(commandUpdate("/unlink", { chatId: 7001, from: 7001 }));
    const [afterChat] = await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, uidA));
    expect(afterChat!.unlinkedAt).not.toBeNull();
  });
});
