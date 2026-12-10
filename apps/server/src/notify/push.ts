import { pushSubscriptions, type Db } from "@sva/db";
import { and, eq, isNull } from "drizzle-orm";
import { isIP } from "node:net";
import { sendNotification, WebPushError, type RequestOptions } from "web-push";
import { pushConfig, type ServerEnv } from "../env";
import type { Logger } from "../log";
import type { ChannelSender } from "./channels";
import { renderTemplate } from "./templates";
import type { RenderedMessage, SendResult } from "./types";

// SSRF guard: the server only POSTs to these push services. A new push service needs an
// explicit addition here.
export const PUSH_HOST_SUFFIXES = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
] as const;

const MAX_ENDPOINT = 2048;
const PUSH_TTL_SEC = 3600;
const PUSH_TIMEOUT_MS = 10_000;

// Only https endpoints on the default port whose host is a listed push service (or a subdomain).
export function isAllowedPushEndpoint(raw: string): boolean {
  if (raw.length > MAX_ENDPOINT) return false;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.port !== "") return false;
  const h = u.hostname;
  if (h === "localhost" || h.startsWith("[") || isIP(h) !== 0) return false;
  return PUSH_HOST_SUFFIXES.some((s) => h === s || h.endsWith(`.${s}`));
}

export interface PushDeps {
  db: Db;
  env: ServerEnv;
  logger: Logger;
  send?: typeof sendNotification;
}

const fail = (retryable: boolean, reason: string): SendResult => ({
  ok: false,
  retryable,
  reason,
});

// Content-free by design: the payload is always the generic template, never msg title or body.
export function createPushChannel(d: PushDeps): ChannelSender {
  const send = d.send ?? sendNotification;
  return {
    channel: "push",
    async send(msg: RenderedMessage, ctx) {
      const cfg = pushConfig(d.env);
      if (!cfg) return fail(false, "push_not_configured");
      const rows = await d.db
        .select({
          id: pushSubscriptions.id,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, ctx.recipientUserId),
            isNull(pushSubscriptions.revokedAt),
          ),
        );
      if (rows.length === 0) return fail(false, "not_linked");
      const { title, body } = renderTemplate("generic_update", ctx.locale, {});
      const payload = JSON.stringify({ v: 1, title, body, url: "/" });
      const options: RequestOptions = {
        vapidDetails: {
          subject: cfg.subject,
          publicKey: cfg.publicKey,
          privateKey: cfg.privateKey,
        },
        TTL: PUSH_TTL_SEC,
        urgency: msg.priority === 0 ? "high" : "normal",
        timeout: PUSH_TIMEOUT_MS,
      };
      let delivered = false;
      let retryable = false;
      let status: number | null = null;
      for (const row of rows) {
        if (!isAllowedPushEndpoint(row.endpoint)) continue;
        try {
          await send(
            {
              endpoint: row.endpoint,
              keys: { p256dh: row.p256dh, auth: row.auth },
            },
            payload,
            options,
          );
          delivered = true;
        } catch (err) {
          if (
            err instanceof WebPushError &&
            (err.statusCode === 404 || err.statusCode === 410)
          ) {
            status = err.statusCode;
            await d.db
              .delete(pushSubscriptions)
              .where(eq(pushSubscriptions.id, row.id));
          } else if (
            err instanceof WebPushError &&
            (err.statusCode === 429 || err.statusCode >= 500)
          ) {
            status = err.statusCode;
            retryable = true;
          } else if (!(err instanceof WebPushError)) {
            retryable = true;
          }
        }
      }
      if (delivered) return { ok: true };
      if (retryable) {
        d.logger.warn("push send failed", {
          meta: { status, outcome: "provider_error" },
        });
        return fail(true, "provider_error");
      }
      if (status !== null)
        d.logger.warn("push send failed", {
          meta: { status, outcome: "not_linked" },
        });
      return fail(false, "not_linked");
    },
  };
}
