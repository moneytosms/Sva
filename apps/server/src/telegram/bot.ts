import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { Bot, type Context } from "grammy";
import type { BotFullInfo, InlineKeyboardButton } from "grammy/types";
import type { Db } from "@sva/db";
import { telegramLinks, telegramLinkTokens } from "@sva/db";
import { audit } from "../audit";
import type { TelegramConfig } from "../env";
import type { Logger } from "../log";
import { toLocale } from "../notify/types";
import { registerBloodCallbacks } from "./blood";
import { registerQuickHelp } from "./quickhelp";

// Deep-link tokens are short, single use and hashed at rest. Telegram caps the ?start payload at
// 64 characters of [A-Za-z0-9_-]; 16 random bytes give 22 characters in base64url.
export const LINK_TOKEN_BYTES = 16;
export const LINK_TOKEN_TTL_MS = 10 * 60_000;
export const LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function newLinkToken(): string {
  return randomBytes(LINK_TOKEN_BYTES).toString("base64url");
}

export function hashLinkToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

export function telegramDeepLink(username: string, token: string): string {
  return `https://t.me/${username}?start=${token}`;
}

export type LinkOutcome = "linked" | "invalid" | "taken";

export interface LinkArgs {
  tokenHash: Buffer;
  telegramUserId: bigint;
  chatId: bigint;
  now: Date;
}

// Binds a Telegram account to the Sva user who asked for the token. Everything runs in one
// transaction: a token is either fully consumed with a link, or it stays unused.
export async function linkFromToken(db: Db, args: LinkArgs): Promise<LinkOutcome> {
  return db.transaction(async (tx) => {
    const [token] = await tx
      .select()
      .from(telegramLinkTokens)
      .where(and(eq(telegramLinkTokens.tokenHash, args.tokenHash), isNull(telegramLinkTokens.usedAt)))
      .limit(1);
    if (!token || token.expiresAt.getTime() <= args.now.getTime()) return "invalid";

    // An active link to another Sva user is never taken over by a fresh token.
    const active = await tx
      .select({ userId: telegramLinks.userId })
      .from(telegramLinks)
      .where(and(eq(telegramLinks.telegramUserId, args.telegramUserId), isNull(telegramLinks.unlinkedAt)));
    if (active.some((row) => row.userId !== token.userId)) return "taken";

    // Consume first, so a second /start with the same token finds it used.
    const used = await tx
      .update(telegramLinkTokens)
      .set({ usedAt: args.now })
      .where(and(eq(telegramLinkTokens.id, token.id), isNull(telegramLinkTokens.usedAt)))
      .returning({ id: telegramLinkTokens.id });
    if (used.length === 0) return "invalid";

    // telegram_user_id is unique across rows: drop this account's own unlinked history first.
    await tx
      .delete(telegramLinks)
      .where(and(eq(telegramLinks.telegramUserId, args.telegramUserId), isNotNull(telegramLinks.unlinkedAt)));

    await tx
      .insert(telegramLinks)
      .values({
        userId: token.userId,
        telegramUserId: args.telegramUserId,
        chatId: args.chatId,
        linkedAt: args.now,
      })
      .onConflictDoUpdate({
        target: telegramLinks.userId,
        set: {
          telegramUserId: args.telegramUserId,
          chatId: args.chatId,
          linkedAt: args.now,
          unlinkedAt: null,
          spokenRepliesAt: null,
        },
      });

    await audit(tx, {
      actorUserId: token.userId,
      actorRole: "user",
      action: "telegram.link",
      outcome: "ok",
      resourceType: "telegram_link",
      resourceId: token.userId,
    });
    return "linked";
  });
}

// Returns the user id that was unlinked, or null when the account had no active link.
export async function unlinkByTelegramUserId(db: Db, telegramUserId: bigint, now: Date): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .update(telegramLinks)
      .set({ unlinkedAt: now, spokenRepliesAt: null })
      .where(and(eq(telegramLinks.telegramUserId, telegramUserId), isNull(telegramLinks.unlinkedAt)))
      .returning({ userId: telegramLinks.userId });
    if (!row) return null;
    await audit(tx, {
      actorUserId: row.userId,
      actorRole: "user",
      action: "telegram.unlink",
      outcome: "ok",
      resourceType: "telegram_link",
      resourceId: row.userId,
    });
    return row.userId;
  });
}

export async function unlinkForUser(db: Db, userId: string, now: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(telegramLinks)
      .set({ unlinkedAt: now, spokenRepliesAt: null })
      .where(and(eq(telegramLinks.userId, userId), isNull(telegramLinks.unlinkedAt)))
      .returning({ userId: telegramLinks.userId });
    if (rows.length === 0) return false;
    await audit(tx, {
      actorUserId: userId,
      actorRole: "user",
      action: "telegram.unlink",
      outcome: "ok",
      resourceType: "telegram_link",
      resourceId: userId,
    });
    return true;
  });
}

// Bot replies carry no health data and never name a person (ADR 0010). Localized copies and the
// digest and nudge templates arrive with the message templates ticket.
const REPLIES = {
  linked: {
    en: "Sva is connected to this Telegram account. Telegram receives your messages before Sva does; linking does not allow outside AI services. Send /unlink any time to disconnect.",
    // needs native review
    ml: "ഈ Telegram അക്കൗണ്ട് Sva-യുമായി ബന്ധിപ്പിച്ചു. നിങ്ങളുടെ സന്ദേശങ്ങൾ Sva-യ്ക്ക് മുമ്പ് Telegram സ്വീകരിക്കുന്നു; അക്കൗണ്ട് ബന്ധിപ്പിക്കുന്നത് പുറത്തുള്ള AI സേവനങ്ങൾക്ക് അനുമതി നൽകുന്നില്ല. ബന്ധം വിച്ഛേദിക്കാൻ എപ്പോൾ വേണമെങ്കിലും /unlink അയയ്ക്കുക.",
    // needs native review
    hi: "यह Telegram खाता Sva से जुड़ गया है। आपके संदेश Sva से पहले Telegram को मिलते हैं; खाता जोड़ने से बाहरी AI सेवाओं को अनुमति नहीं मिलती। खाता अलग करने के लिए कभी भी /unlink भेजें।",
  },
  invalid: "This link is not valid or has expired. Open Sva, Settings, Telegram, and make a new link.",
  taken: "This Telegram account is already connected to another Sva account. Disconnect it there first.",
  unlinked: "Sva is disconnected from this Telegram account. You can connect it again from Sva Settings.",
  start: "Open Sva, Settings, Telegram, and choose Connect Telegram to get a link.",
} as const;

export type SendOutcome = { ok: true } | { ok: false; reason: "telegram_error" };

export interface TelegramRuntime {
  bot: Bot;
  handleUpdate(update: unknown): Promise<void>;
  sendHtml(chatId: string, html: string, buttons?: InlineKeyboardButton[][]): Promise<SendOutcome>;
  stop(): Promise<void>;
}

export interface TelegramDeps {
  db: Db;
  logger: Logger;
}

// A user-supplied update is data, never an instruction: only these handlers read it, and they
// ignore every chat type except a private chat.
export function createTelegramBot(
  deps: TelegramDeps,
  cfg: Pick<TelegramConfig, "token" | "username">,
  opts: {
    botInfo?: BotFullInfo;
    now?: () => Date;
    // Injected by tests so no reply ever reaches api.telegram.org.
    send?: (chatId: string, text: string) => Promise<void>;
  } = {},
): TelegramRuntime {
  const now = opts.now ?? (() => new Date());
  // Every capability is off: the bot only answers direct commands and sends messages.
  const botInfo: BotFullInfo =
    opts.botInfo ?? {
      id: Number(cfg.token.split(":")[0] ?? 0),
      is_bot: true,
      first_name: "Sva",
      username: cfg.username,
      can_join_groups: false,
      can_read_all_group_messages: false,
      supports_guest_queries: false,
      supports_inline_queries: false,
      needs_inline_query_location: false,
      can_connect_to_business: false,
      has_main_web_app: false,
      has_topics_enabled: false,
      allows_users_to_create_topics: false,
      has_topic_sidebar: false,
      can_manage_bots: false,
      supports_join_request_queries: false,
    };
  // botInfo skips grammY's getMe call, so creating a bot never touches the network.
  const bot = new Bot(cfg.token, { botInfo });
  const send =
    opts.send ??
    (async (chatId: string, text: string) => {
      try {
        await bot.api.sendMessage(chatId, text);
      } catch {
        // A blocked bot or an outage must not break the update handler.
      }
    });

  bot.command("start", async (ctx) => {
    // Only a private chat can be linked; a group update changes nothing.
    if (ctx.chat.type !== "private" || !ctx.from) return;
    const payload = (ctx.match ?? "").trim();
    if (!LINK_TOKEN_PATTERN.test(payload)) {
      await send(String(ctx.chat.id), REPLIES.start);
      return;
    }
    const outcome = await linkFromToken(deps.db, {
      tokenHash: hashLinkToken(payload),
      telegramUserId: BigInt(ctx.from.id),
      chatId: BigInt(ctx.chat.id),
      now: now(),
    });
    if (outcome !== "linked") deps.logger.info("telegram link refused", { meta: { outcome } });
    await send(String(ctx.chat.id), outcome === "linked" ? REPLIES.linked[toLocale(ctx.from.language_code)] : REPLIES[outcome]);
  });

  bot.command("unlink", async (ctx) => {
    if (ctx.chat.type !== "private" || !ctx.from) return;
    await unlinkByTelegramUserId(deps.db, BigInt(ctx.from.id), now());
    await send(String(ctx.chat.id), REPLIES.unlinked);
  });

  registerBloodCallbacks(bot, deps.db, cfg.token);
  const voice = registerQuickHelp(bot, deps.db, { token: cfg.token, apiInternalUrl: process.env.API_INTERNAL_URL ?? "http://api:8000", appOrigin: process.env.APP_ORIGIN ?? "http://localhost:3000" });

  bot.command("voice", voice);

  return {
    bot,
    async handleUpdate(update: unknown): Promise<void> {
      await bot.handleUpdate(update as Parameters<Bot["handleUpdate"]>[0]);
    },
    async sendHtml(chatId, html, buttons): Promise<SendOutcome> {
      try {
        await bot.api.sendMessage(chatId, html, {
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true },
          ...(buttons ? { reply_markup: { inline_keyboard: buttons } } : {}),
        });
        return { ok: true };
      } catch {
        // Provider error text can carry the chat id, so only a reason enum is kept.
        return { ok: false, reason: "telegram_error" };
      }
    },
    async stop(): Promise<void> {
      await bot.stop().catch(() => {});
    },
  };
}

export function startTelegramBot(deps: TelegramDeps, cfg: TelegramConfig): TelegramRuntime {
  const runtime = createTelegramBot(deps, cfg);
  if (cfg.mode === "polling") {
    // Local development only: production receives updates on the Caddy webhook path.
    void runtime.bot.start({ onStart: () => deps.logger.info("telegram bot polling", { meta: { mode: "polling" } }) });
  } else {
    deps.logger.info("telegram bot ready", { meta: { mode: "webhook" } });
  }
  return runtime;
}

export type TelegramCommandHandler = (ctx: Context, args: string) => Promise<void>;
export type TelegramCallbackHandler = (ctx: Context) => Promise<void>;

// Tickets that add commands and inline buttons register them on the bot this module creates.
export function registerCommandHandler(
  runtime: TelegramRuntime,
  command: string,
  handler: TelegramCommandHandler,
): void {
  runtime.bot.command(command, (ctx) => handler(ctx, (ctx.match ?? "").trim()));
}

export function registerCallbackHandler(
  runtime: TelegramRuntime,
  pattern: RegExp,
  handler: TelegramCallbackHandler,
): void {
  runtime.bot.callbackQuery(pattern, async (ctx) => {
    await handler(ctx);
    await ctx.answerCallbackQuery().catch(() => {});
  });
}
