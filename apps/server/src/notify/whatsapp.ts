import { featureFlags, user, type Db } from "@sva/db";
import { eq } from "drizzle-orm";
import type { DbTx } from "../dbtx";
import type { ServerEnv } from "../env";
import type { Logger } from "../log";
import type { ChannelSender } from "./channels";
import { enqueue } from "./outbox";
import type { SendResult } from "./types";

// Demo channel only (ADR 0010, F-WA-1): a content-free Cloud API template sent to at most
// five allowlisted testers on Meta's test number. Meta's policy bars health information,
// so nothing from the outbox row, the account or the rendered message reaches the request.

export type WaEnv = Pick<
  ServerEnv,
  | "WHATSAPP_ENABLED"
  | "WHATSAPP_PHONE_NUMBER_ID"
  | "WHATSAPP_ACCESS_TOKEN"
  | "WHATSAPP_TEMPLATE_NAME"
  | "WHATSAPP_TEMPLATE_LANG"
  | "WHATSAPP_GRAPH_VERSION"
  | "WHATSAPP_ALLOWLIST"
>;

export const WHATSAPP_FLAG = "whatsapp_demo";
export const WHATSAPP_TIMEOUT_MS = 10_000;
const NOT_ALLOWED_CODE = 131030;
const E164 = /^\+[1-9]\d{9,14}$/;

// "+91 90000-00000" and "0091 90000 00000" become "+919000000000"; anything else is null.
export function normalizeE164(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let s = phone.replace(/[\s\-().]/g, "");
  if (s.startsWith("00")) s = `+${s.slice(2)}`;
  return E164.test(s) ? s : null;
}

export function allowlist(env: Pick<WaEnv, "WHATSAPP_ALLOWLIST">): string[] {
  const xs = env.WHATSAPP_ALLOWLIST.split(",").map((x) => normalizeE164(x.trim()));
  return [...new Set(xs.filter((x): x is string => x !== null))];
}

export function isWhatsappEnabled(env: WaEnv): boolean {
  return (
    env.WHATSAPP_ENABLED === "true" &&
    !!env.WHATSAPP_PHONE_NUMBER_ID &&
    !!env.WHATSAPP_ACCESS_TOKEN &&
    !!env.WHATSAPP_TEMPLATE_NAME &&
    !!env.WHATSAPP_GRAPH_VERSION &&
    allowlist(env).length > 0
  );
}

async function flagOn(db: DbTx): Promise<boolean> {
  const r = await db.select({ on: featureFlags.enabled }).from(featureFlags).where(eq(featureFlags.key, WHATSAPP_FLAG));
  return r[0]?.on === true;
}

// The account phone, only when it normalizes to an allowlisted number.
async function allowedPhone(db: DbTx, env: WaEnv, userId: string): Promise<string | null> {
  const r = await db.select({ phone: user.phone }).from(user).where(eq(user.id, userId));
  const p = normalizeE164(r[0]?.phone);
  return p && allowlist(env).includes(p) ? p : null;
}

export type NudgeResult = { ok: true; id: string; created: boolean } | { ok: false; reason: "disabled" | "recipient_not_allowed" };

// Callers build `dedupeKey` from ids and enums only; the script uses one key per user per hour.
export async function enqueueDemoNudge(
  tx: DbTx,
  a: { userId: string; dedupeKey: string },
  env: WaEnv,
): Promise<NudgeResult> {
  if (!isWhatsappEnabled(env) || !(await flagOn(tx))) return { ok: false, reason: "disabled" };
  if (!(await allowedPhone(tx, env, a.userId))) return { ok: false, reason: "recipient_not_allowed" };
  const r = await enqueue(tx, {
    channel: "whatsapp",
    recipientUserId: a.userId,
    template: "generic_update",
    params: {},
    priority: 5,
    dedupeKey: a.dedupeKey,
  });
  return { ok: true, ...r };
}

export interface WhatsappDeps {
  db: Db;
  env: WaEnv;
  logger: Logger;
  fetch?: typeof fetch;
}

const fail = (retryable: boolean, reason: string): SendResult => ({ ok: false, retryable, reason });

async function errorCode(res: Response): Promise<number | null> {
  try {
    const j: unknown = await res.json();
    const e = typeof j === "object" && j !== null ? (j as { error?: unknown }).error : undefined;
    const c = typeof e === "object" && e !== null ? (e as { code?: unknown }).code : undefined;
    return typeof c === "number" ? c : null;
  } catch {
    return null;
  }
}

export function createWhatsappChannel(d: WhatsappDeps): ChannelSender {
  const f = d.fetch ?? fetch;
  return {
    channel: "whatsapp",
    // `msg` is deliberately unused: the Cloud API template is fixed text approved by Meta.
    async send(_msg, ctx) {
      const env = d.env;
      if (!isWhatsappEnabled(env) || !(await flagOn(d.db))) return fail(false, "disabled");
      const to = await allowedPhone(d.db, env, ctx.recipientUserId);
      if (!to) return fail(false, "recipient_not_allowed");
      const url = `https://graph.facebook.com/${env.WHATSAPP_GRAPH_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
      const body = {
        messaging_product: "whatsapp",
        to: to.slice(1),
        type: "template",
        template: { name: env.WHATSAPP_TEMPLATE_NAME, language: { code: env.WHATSAPP_TEMPLATE_LANG } },
      };
      let res: Response;
      try {
        res = await f(url, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}` },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(WHATSAPP_TIMEOUT_MS),
        });
      } catch {
        d.logger.warn("whatsapp send failed", { meta: { reason: "network_error" } });
        return fail(true, "network_error");
      }
      if (res.ok) return { ok: true };
      const code = await errorCode(res);
      let retry = false;
      let reason = "provider_rejected";
      if (code === NOT_ALLOWED_CODE) reason = "recipient_not_allowed";
      else if (res.status === 429) [retry, reason] = [true, "rate_limited"];
      else if (res.status >= 500) [retry, reason] = [true, "provider_unavailable"];
      else if (res.status === 401 || res.status === 403) reason = "provider_auth";
      d.logger.warn("whatsapp send failed", { meta: { status: res.status, code, reason } });
      return fail(retry, reason);
    },
  };
}
