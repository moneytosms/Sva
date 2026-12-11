import { createHmac, timingSafeEqual } from "node:crypto";
import { BloodComponentSchema, BloodGroupSchema, KeralaDistrictSchema } from "@sva/contracts";
import { bloodRequests, telegramLinks, user, type Db } from "@sva/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Bot } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import { z } from "zod";
import type { AuthUser } from "../auth/middleware";
import { AppError } from "../errors";
import { toLocale, type Locale, type SendResult } from "../notify/types";
import { respond, viewFor } from "../services/blood";
import { escapeHtml } from "./templates";

type Decision = "accepted" | "declined";
type Contact = { name: string; phone: string };
type Outcome =
  | { outcome: "accepted"; contact: Contact | null }
  | { outcome: "declined" | "unavailable" | "check_account" | "ignored" };

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const CALLBACK = /^blood:([\da-f-]{36}):([ad]):([A-Za-z0-9_-]{16})$/u;
const notice = z.object({
  requestId: z.string().regex(UUID), group: BloodGroupSchema, units: z.number().int().min(1).max(6),
  component: z.string().transform((s) => s.replace(/ /gu, "_")).pipe(BloodComponentSchema), district: KeralaDistrictSchema,
});

const copy = {
  en: {
    heading: "A matched blood request",
    never: "Never pay for blood.",
    centre: "The blood centre decides whether you can donate.",
    share: "Your account phone is shared with the requester if you accept.",
    accept: "I can donate", decline: "I can’t donate",
    accepted: "You accepted. Contact the requester to coordinate with the blood centre.",
    declined: "Thanks for letting us know.",
    unavailable: "This request is no longer available.",
    check_account: "Open Sva and check your account contact and donor availability.",
    components: { whole_blood: "whole blood", red_cells: "red cells", platelets: "platelets", plasma: "plasma" },
  },
  ml: {
    heading: "പൊരുത്തപ്പെട്ട രക്ത അഭ്യർത്ഥന",
    never: "രക്തത്തിനായി പണം നൽകാതിരിക്കുക.",
    centre: "രക്തദാനം ചെയ്യാനാകുമോ എന്ന് രക്തകേന്ദ്രം തീരുമാനിക്കും.",
    share: "സ്വീകരിച്ചാൽ അക്കൗണ്ടിലെ ഫോൺ നമ്പർ അഭ്യർത്ഥിച്ചയാളുമായി പങ്കിടും.",
    accept: "എനിക്ക് ദാനം ചെയ്യാം", decline: "എനിക്ക് ദാനം ചെയ്യാനാകില്ല",
    accepted: "നിങ്ങൾ സ്വീകരിച്ചു. രക്തകേന്ദ്രവുമായി ക്രമീകരിക്കാൻ അഭ്യർത്ഥിച്ചയാളെ ബന്ധപ്പെടുക.",
    declined: "അറിയിച്ചതിന് നന്ദി.",
    unavailable: "ഈ അഭ്യർത്ഥന ഇപ്പോൾ ലഭ്യമല്ല.",
    check_account: "Sva തുറന്ന് അക്കൗണ്ട് ബന്ധപ്പെടാനുള്ള വിവരവും രക്തദാന ലഭ്യതയും പരിശോധിക്കുക.",
    components: { whole_blood: "മുഴുവൻ രക്തം", red_cells: "ചുവന്ന രക്താണുക്കൾ", platelets: "പ്ലേറ്റ്ലെറ്റുകൾ", plasma: "പ്ലാസ്മ" },
  },
  hi: {
    heading: "आपसे मेल खाने वाला रक्त अनुरोध",
    never: "रक्त के लिए कभी भुगतान न करें।",
    centre: "रक्त केंद्र तय करेगा कि आप दान कर सकते हैं या नहीं।",
    share: "स्वीकार करने पर आपका खाता फ़ोन अनुरोधकर्ता के साथ साझा होगा।",
    accept: "मैं दान कर सकता हूँ", decline: "मैं दान नहीं कर सकता",
    accepted: "आपने स्वीकार किया। रक्त केंद्र के साथ समन्वय के लिए अनुरोधकर्ता से संपर्क करें।",
    declined: "बताने के लिए धन्यवाद।",
    unavailable: "यह अनुरोध अब उपलब्ध नहीं है।",
    check_account: "Sva खोलें और खाते की संपर्क जानकारी और दान की उपलब्धता जाँचें।",
    components: { whole_blood: "संपूर्ण रक्त", red_cells: "लाल रक्त कोशिकाएँ", platelets: "प्लेटलेट्स", plasma: "प्लाज़्मा" },
  },
} as const;

function signature(secret: string, chatId: string, requestId: string, action: string): string {
  // 96-bit truncated MAC, domain-separated and bound to this recipient, request and action.
  return createHmac("sha256", secret).update(`sva:blood:v1:${chatId}:${requestId}:${action}`).digest("base64url").slice(0, 16);
}

export function buildBloodTelegram(params: unknown, locale: Locale, chatId: string, secret: string) {
  const item = notice.safeParse(params);
  if (!item.success || !secret) return null;
  const { requestId, group, units, component, district } = item.data;
  const t = copy[locale];
  const text = [t.heading, `${group} · ${units} · ${t.components[component]} · ${district}`, t.never, t.centre, t.share]
    .map(escapeHtml).join("\n");
  const callback = (action: "a" | "d") => `blood:${requestId}:${action}:${signature(secret, chatId, requestId, action)}`;
  const buttons: InlineKeyboardButton[][] = [[
    { text: t.accept, callback_data: callback("a") },
    { text: t.decline, callback_data: callback("d") },
  ]];
  return { text, buttons };
}

export async function sendBloodRequestTelegram(
  send: (chatId: string, html: string, buttons: InlineKeyboardButton[][]) => Promise<SendResult>,
  params: unknown, locale: Locale, chatId: string, secret: string,
): Promise<SendResult> {
  const message = buildBloodTelegram(params, locale, chatId, secret);
  return message ? send(chatId, message.text, message.buttons) : { ok: false, retryable: false, reason: "content_missing" };
}

export type BloodCallbackDeps = {
  actor: (chatId: string, fromId: string) => Promise<AuthUser | null>;
  update: (actor: AuthUser, requestId: string, decision: Decision) => Promise<Outcome>;
  reply: (text: string) => Promise<void>;
};

export async function handleBloodCallback(
  deps: BloodCallbackDeps, input: { data: string; chatId: string; fromId: string; secret: string },
) {
  const match = CALLBACK.exec(input.data);
  if (!match || !input.secret || input.chatId !== input.fromId) return;
  const [, id, action, proof] = match;
  if (!id || !UUID.test(id) || !action || !proof) return;
  if (!timingSafeEqual(Buffer.from(proof), Buffer.from(signature(input.secret, input.chatId, id, action)))) return;
  const actor = await deps.actor(input.chatId, input.fromId);
  if (!actor) return;

  const result = await deps.update(actor, id, action === "a" ? "accepted" : "declined");
  const t = copy[toLocale(actor.locale)];
  if (result.outcome === "ignored") return;
  if (result.outcome === "accepted") {
    // Plain Telegram reply. Only respond() or an authorized already-accepted view produces this contact.
    await deps.reply(result.contact ? `${t.accepted}\n${result.contact.name}\n${result.contact.phone}` : t.accepted);
  } else await deps.reply(t[result.outcome]);
}

async function updateDecision(db: Db, actor: AuthUser, requestId: string, decision: Decision): Promise<Outcome> {
  try {
    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const a = { user: actor };
      // Lock in the same order as respond() so concurrent Telegram callbacks observe the latest decision.
      await tx.select({ id: bloodRequests.id }).from(bloodRequests).where(eq(bloodRequests.id, requestId)).for("update");
      const view = await viewFor(tx, a, requestId, now);
      if (view.myRole !== "donor" || !("myResponse" in view)) return { outcome: "ignored" } as const;
      if (view.status !== "open" || view.myResponse === "expired") return { outcome: "unavailable" } as const;
      if (view.myResponse === "accepted") return { outcome: "accepted", contact: view.contact } as const;
      if (view.myResponse === "declined" && decision === "declined") return { outcome: "declined" } as const;
      const changed = await respond(tx, a, requestId, decision, now);
      return decision === "accepted" ? { outcome: "accepted", contact: changed.contact } as const : { outcome: "declined" } as const;
    });
    return result;
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    if (error.code === "NOT_FOUND" || error.code === "FORBIDDEN") return { outcome: "ignored" };
    if (error.code === "REQUEST_EXPIRED") return { outcome: "unavailable" };
    return { outcome: "check_account" };
  }
}

export function registerBloodCallbacks(bot: Bot, db: Db, secret: string): void {
  bot.callbackQuery(CALLBACK, async (ctx) => {
    if (ctx.chat?.type !== "private" || !ctx.from || ctx.from.is_bot) return;
    await ctx.answerCallbackQuery().catch(() => {});
    await handleBloodCallback({
      async actor(chatId, fromId) {
        const [row] = await db.select({
          id: user.id, email: user.email, name: user.name, locale: user.locale, timezone: user.timezone, role: user.role,
        }).from(telegramLinks).innerJoin(user, eq(user.id, telegramLinks.userId))
          .where(and(
            eq(telegramLinks.chatId, BigInt(chatId)), eq(telegramLinks.telegramUserId, BigInt(fromId)),
            isNull(telegramLinks.unlinkedAt), isNull(user.deletedAt), eq(user.role, "user"),
            sql`(${user.banned} IS DISTINCT FROM true OR ${user.banExpires} <= now())`,
          )).limit(1);
        return row ? { ...row, role: "user" } : null;
      },
      update: (actor, requestId, decision) => updateDecision(db, actor, requestId, decision),
      reply: async (text) => { await ctx.reply(text).catch(() => {}); },
    }, { data: ctx.callbackQuery.data, chatId: String(ctx.chat.id), fromId: String(ctx.from.id), secret });
  });
}
