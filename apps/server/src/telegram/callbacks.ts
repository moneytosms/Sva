import { careLinks, sosEvents, telegramLinks, user, type Db } from "@sva/db";
import { and, eq, isNull } from "drizzle-orm";
import type { Context } from "grammy";
import { audit } from "../audit";
import type { Logger } from "../log";
import type { Locale } from "../notify/types";
import { toLocale } from "../notify/types";
import type { TelegramRuntime } from "./bot";
import { registerCallbackHandler } from "./bot";
import { callbackLine } from "./templates";

export const MUTE_MS = 24 * 60 * 60 * 1000;

// Callback data is at most 64 bytes. `v1:called:<uuid>` is 45, so no more fields fit.
const CALLBACK = /^v1:(called|mute):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export type CallbackAction = { kind: "called" | "mute"; target: string };

export function parseCallback(data: string): CallbackAction | null {
  const m = CALLBACK.exec(data);
  if (!m) return null;
  return m[1] === "called" ? { kind: "called", target: m[2] } : { kind: "mute", target: m[2] };
}

export type CallbackOutcome = "ok" | "ignored";

// Bound Telegram identity, never the Sva user id from callback data: a stranger who guesses a
// uuid must change nothing. Every refusal is logged as an enum, never with message content.
export async function handleTelegramCallback(
  deps: { db: Db; logger: Logger; now?: () => Date },
  input: { fromTelegramUserId: bigint; data: string; edit: (line: string) => Promise<void> },
): Promise<CallbackOutcome> {
  const now = (deps.now ?? (() => new Date()))();
  const parsed = parseCallback(input.data);
  if (!parsed) {
    deps.logger.info("telegram callback ignored", { meta: { reason: "malformed" } });
    return "ignored";
  }
  const [link] = await deps.db
    .select()
    .from(telegramLinks)
    .where(and(eq(telegramLinks.telegramUserId, input.fromTelegramUserId), isNull(telegramLinks.unlinkedAt)))
    .limit(1);
  if (!link) {
    deps.logger.info("telegram callback ignored", { meta: { reason: "not_linked" } });
    return "ignored";
  }
  const [u] = await deps.db.select({ locale: user.locale }).from(user).where(eq(user.id, link.userId)).limit(1);
  const locale: Locale = toLocale(u?.locale);

  if (parsed.kind === "called") {
    const [ev] = await deps.db.select().from(sosEvents).where(eq(sosEvents.id, parsed.target)).limit(1);
    if (!ev) {
      deps.logger.info("telegram callback ignored", { meta: { reason: "sos_not_found" } });
      return "ignored";
    }
    const [care] = await deps.db
      .select({ scopes: careLinks.scopes })
      .from(careLinks)
      .where(
        and(
          eq(careLinks.subjectId, ev.subjectId),
          eq(careLinks.granteeUserId, link.userId),
          eq(careLinks.status, "active"),
        ),
      )
      .limit(1);
    if (!care || !care.scopes.includes("receive_sos")) {
      deps.logger.info("telegram callback ignored", { meta: { reason: "scope_missing" } });
      return "ignored";
    }
    // There is no acknowledgement column, so the audit row is the record.
    await deps.db.transaction((tx) =>
      audit(tx, {
        actorUserId: link.userId,
        actorRole: "user",
        action: "sos.ack",
        outcome: "ok",
        subjectId: ev.subjectId,
        resourceType: "sos_event",
        resourceId: ev.id,
      }),
    );
    await input.edit(callbackLine(locale, "called"));
    return "ok";
  }

  const [care] = await deps.db
    .select({ scopes: careLinks.scopes })
    .from(careLinks)
    .where(
      and(
        eq(careLinks.subjectId, parsed.target),
        eq(careLinks.granteeUserId, link.userId),
        eq(careLinks.status, "active"),
      ),
    )
    .limit(1);
  if (!care || (!care.scopes.includes("receive_missed_dose") && !care.scopes.includes("view_summary"))) {
    deps.logger.info("telegram callback ignored", { meta: { reason: "scope_missing" } });
    return "ignored";
  }
  const until = new Date(now.getTime() + MUTE_MS);
  await deps.db.transaction(async (tx) => {
    await tx.update(telegramLinks).set({ mutedUntil: until }).where(eq(telegramLinks.userId, link.userId));
    await audit(tx, {
      actorUserId: link.userId,
      actorRole: "user",
      action: "telegram.mute",
      outcome: "ok",
      subjectId: parsed.target,
      resourceType: "telegram_link",
      resourceId: link.userId,
    });
  });
  deps.logger.info("telegram muted", { meta: { until: until.toISOString() } });
  await input.edit(callbackLine(locale, "muted"));
  return "ok";
}

// Keeps the original message (its summary or SOS text) and drops the button it answers.
async function editWithLine(ctx: Context, line: string): Promise<void> {
  const msg = ctx.callbackQuery?.message;
  if (!msg || !("text" in msg) || !msg.text) return;
  await ctx.api
    .editMessageText(msg.chat.id, msg.message_id, `${msg.text}\n\n${line}`, {
      parse_mode: "HTML",
      reply_markup: { inline_keyboard: [] },
    })
    .catch(() => {});
}

export function registerTelegramCallbacks(runtime: TelegramRuntime, deps: { db: Db; logger: Logger }): void {
  registerCallbackHandler(runtime, /^v1:/, async (ctx) => {
    if (!ctx.from) return;
    await handleTelegramCallback(deps, {
      fromTelegramUserId: BigInt(ctx.from.id),
      data: ctx.callbackQuery?.data ?? "",
      edit: (line) => editWithLine(ctx, line),
    });
  });
}
