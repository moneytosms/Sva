import { telegramLinks, type Db } from "@sva/db";
import { and, eq, isNull } from "drizzle-orm";
import { Bot, GrammyError } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import type { Logger } from "../log";
import { registerChannel, type ChannelSender } from "../notify/channels";
import type { RenderedMessage, SendResult } from "../notify/types";
import type { TelegramRuntime } from "./bot";
import { sendBloodRequestTelegram } from "./blood";
import { registerTelegramCallbacks } from "./callbacks";
import { loadTelegramData, registerTelegramVars, renderTelegram, type TelegramButton } from "./templates";

const fail = (retryable: boolean, reason: string): SendResult => ({ ok: false, retryable, reason });

function keyboard(buttons: TelegramButton[]): InlineKeyboardButton[][] {
  return [
    buttons.map((b): InlineKeyboardButton =>
      b.url ? { text: b.text, url: b.url } : { text: b.text, callback_data: b.callbackData ?? "" },
    ),
  ];
}

// The sender only reads enums from Telegram errors; provider text can hold the chat id.
export function botSender(bot: Bot): (chatId: string, html: string, buttons: InlineKeyboardButton[][]) => Promise<SendResult> {
  return async (chatId, html, buttons) => {
    try {
      await bot.api.sendMessage(chatId, html, {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        ...(buttons.length > 0 ? { reply_markup: { inline_keyboard: buttons } } : {}),
      });
      return { ok: true };
    } catch (e) {
      const code = e instanceof GrammyError ? e.error_code : 0;
      // 429 is retried by the outbox worker's backoff. 403 means the person blocked the bot.
      if (code === 429) return fail(true, "rate_limited");
      if (code === 403) return fail(false, "telegram_blocked");
      if (code >= 400 && code < 500) return fail(false, "telegram_rejected");
      return fail(true, "telegram_error");
    }
  };
}

export interface TelegramChannelDeps {
  db: Db;
  logger: Logger;
  appOrigin?: string | null;
  now?: () => Date;
  bloodCallbackSecret?: string;
  send?: (chatId: string, html: string, buttons: InlineKeyboardButton[][]) => Promise<SendResult>;
}

// A muted caregiver gets nothing for a digest or a nudge, but an SOS is never muted.
export function createTelegramChannel(deps: TelegramChannelDeps): ChannelSender {
  const now = deps.now ?? (() => new Date());
  return {
    channel: "telegram",
    async send(msg: RenderedMessage, ctx) {
      if (!deps.send) return fail(false, "channel_not_configured");
      const [link] = await deps.db
        .select({ chatId: telegramLinks.chatId, mutedUntil: telegramLinks.mutedUntil })
        .from(telegramLinks)
        .where(and(eq(telegramLinks.userId, ctx.recipientUserId), isNull(telegramLinks.unlinkedAt)))
        .limit(1);
      if (!link) return fail(false, "channel_not_linked");

      const sos = msg.template === "sos_alert" || (msg.template === "generic_update" && msg.params.kind === "sos_cancelled");
      const muted = link.mutedUntil !== null && link.mutedUntil.getTime() > now().getTime();
      if (muted && !sos) {
        deps.logger.info("telegram message muted", { meta: { outboxId: msg.id, template: msg.template } });
        return { ok: true };
      }

      if (msg.template === "blood_request") {
        return sendBloodRequestTelegram(deps.send, msg.params, ctx.locale, String(link.chatId), deps.bloodCallbackSecret ?? "");
      }

      const subjectId = typeof msg.params.subjectId === "string" ? msg.params.subjectId : null;
      const data = await loadTelegramData(deps.db, { template: msg.template, params: msg.params, subjectId }, now());
      if (!data) return fail(false, "content_missing");
      const out = renderTelegram(msg.template, ctx.locale, data, { appOrigin: deps.appOrigin ?? null });
      if (!out) return fail(false, "template_unsupported");

      const res = await deps.send(String(link.chatId), out.text, keyboard(out.buttons));
      if (!res.ok) {
        deps.logger.warn("telegram send failed", {
          meta: { outboxId: msg.id, template: msg.template, reason: res.reason, retryable: res.retryable },
        });
      }
      return res;
    },
  };
}

// One call wires the outbox channel and the inline-button handlers onto the running bot.
export function registerTelegram(deps: { db: Db; logger: Logger; appOrigin?: string | null }, runtime: TelegramRuntime): () => void {
  const offVars = registerTelegramVars();
  const offChannel = registerChannel(createTelegramChannel({ ...deps, bloodCallbackSecret: runtime.bot.token, send: botSender(runtime.bot) }));
  registerTelegramCallbacks(runtime, deps);
  return () => {
    offChannel();
    offVars();
  };
}
