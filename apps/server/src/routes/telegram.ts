import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { telegramLinks, telegramLinkTokens } from "@sva/db";
import { TelegramLinkStatusResponse, TelegramLinkTokenResponse } from "@sva/contracts";
import type { AppEnv } from "../app";
import { requireAuth } from "../auth/middleware";
import type { AppDeps } from "../deps";
import { getEnv, telegramConfig, type TelegramConfig } from "../env";
import { AppError } from "../errors";
import { RateLimiter } from "../ratelimit";
import {
  createTelegramBot,
  hashLinkToken,
  LINK_TOKEN_TTL_MS,
  newLinkToken,
  telegramDeepLink,
  unlinkForUser,
  type TelegramRuntime,
} from "../telegram/bot";
import { actorOf } from "./subjects";

const FIFTEEN_MINUTES = 15 * 60_000;
// A person links a chat once; a few retries are enough and a stuck client cannot spam tokens.
const linkTokenLimit = new RateLimiter({ max: 10, windowMs: FIFTEEN_MINUTES });
const DEFAULT_DIGEST_TIME = "08:00";

const sameSecret = (given: string, expected: string): boolean => {
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  // Length is compared first because timingSafeEqual throws on different sizes.
  return a.length === b.length && timingSafeEqual(a, b);
};

// Telegram routes live on the app root, not under /api/v1: the webhook path is fixed at
// /api/telegram/webhook by ADR 0010 and the Caddy route table.
export function telegramRoutes(
  deps: AppDeps,
  secret: string,
  cfg: () => TelegramConfig | null = () => telegramConfig(getEnv()),
): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  // One bot per router; a config change (a test swapping tokens) builds a fresh one.
  let runtime: TelegramRuntime | null = null;
  let runtimeToken: string | null = null;
  const botFor = (c: TelegramConfig): TelegramRuntime => {
    if (!runtime || runtimeToken !== c.token) {
      runtime = createTelegramBot({ db: deps.db, logger: deps.logger }, c);
      runtimeToken = c.token;
    }
    return runtime;
  };

  r.post("/api/v1/telegram/link-token", requireAuth, async (c) => {
    const config = cfg();
    if (!config) throw new AppError("PROVIDER_UNAVAILABLE", "Telegram is not set up on this server.");
    const actor = actorOf(c, secret);
    const limited = linkTokenLimit.hit(`telegram:u:${actor.user.id}`);
    if (!limited.ok) {
      throw new AppError("RATE_LIMITED", "Too many requests. Please wait a moment and try again.", {
        retryable: true,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      });
    }
    const token = newLinkToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + LINK_TOKEN_TTL_MS);
    await deps.db.insert(telegramLinkTokens).values({
      userId: actor.user.id,
      tokenHash: hashLinkToken(token),
      expiresAt,
    });
    // Only the hash is stored; the plaintext token exists in this response and nowhere else.
    return c.json(
      TelegramLinkTokenResponse.parse({
        deepLink: telegramDeepLink(config.username, token),
        expiresAt: expiresAt.toISOString(),
      }),
    );
  });

  r.get("/api/v1/telegram/link", requireAuth, async (c) => {
    const actor = actorOf(c, secret);
    const [row] = await deps.db
      .select()
      .from(telegramLinks)
      .where(eq(telegramLinks.userId, actor.user.id))
      .limit(1);
    const linked = row !== undefined && row.unlinkedAt === null;
    return c.json(
      TelegramLinkStatusResponse.parse({
        linked,
        linkedAt: linked ? row.linkedAt.toISOString() : null,
        digestTime: row?.digestTime ?? DEFAULT_DIGEST_TIME,
        mutedUntil: linked ? (row.mutedUntil?.toISOString() ?? null) : null,
      }),
    );
  });

  r.delete("/api/v1/telegram/link", requireAuth, async (c) => {
    const actor = actorOf(c, secret);
    await unlinkForUser(deps.db, actor.user.id, new Date());
    return c.body(null, 204);
  });

  r.post("/api/telegram/webhook", async (c) => {
    const config = cfg();
    // Without a webhook secret the endpoint is not open at all.
    if (!config || !config.webhookSecret) throw new AppError("NOT_FOUND", "Not found.");
    const given = c.req.header("x-telegram-bot-api-secret-token") ?? "";
    if (!given) throw new AppError("UNAUTHENTICATED", "Not allowed.");
    if (!sameSecret(given, config.webhookSecret)) throw new AppError("FORBIDDEN", "Not allowed.");
    // The body is read only after the secret check, so an unknown caller never reaches the bot.
    const body: unknown = await c.req.json().catch(() => null);
    if (!body || typeof body !== "object") throw new AppError("INVALID_INPUT", "Some details were not valid.");
    await botFor(config).handleUpdate(body);
    return c.json({ ok: true });
  });

  return r;
}
