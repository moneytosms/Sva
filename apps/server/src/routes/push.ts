import {
  PushPublicKeyResponse,
  PushSubscriptionRequest,
  PushSubscriptionResponse,
} from "@sva/contracts";
import { pushSubscriptions } from "@sva/db";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { Hono } from "hono";
import type { AppEnv } from "../app";
import { requireAuth } from "../auth/middleware";
import { audit } from "../audit";
import type { AppDeps } from "../deps";
import { getEnv, pushConfig, type VapidEnv } from "../env";
import { AppError } from "../errors";
import { isAllowedPushEndpoint } from "../notify/push";
import { RateLimiter } from "../ratelimit";
import { actorOf, idParam } from "./subjects";

const HOUR = 60 * 60_000;
const MAX_SUBSCRIPTIONS = 5;
const subscribeLimit = new RateLimiter({ max: 10, windowMs: HOUR });

// env is read lazily so building the app never requires VAPID values to be present.
export function pushRoutes(
  deps: AppDeps,
  secret: string,
  env: () => VapidEnv = getEnv,
): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  r.use("/push/subscriptions", requireAuth);
  r.use("/push/subscriptions/*", requireAuth);

  r.get("/push/public-key", (c) => {
    const cfg = pushConfig(env());
    if (!cfg) throw new AppError("NOT_FOUND", "push_not_configured");
    return c.json(PushPublicKeyResponse.parse({ publicKey: cfg.publicKey }));
  });

  r.post("/push/subscriptions", async (c) => {
    const p = PushSubscriptionRequest.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!p.success)
      throw new AppError("INVALID_INPUT", "Some details were not valid.", {
        status: 422,
      });
    if (!isAllowedPushEndpoint(p.data.endpoint))
      throw new AppError("INVALID_INPUT", "Some details were not valid.", {
        status: 422,
      });
    const actor = actorOf(c, secret);
    const userId = actor.user.id;
    const rl = subscribeLimit.hit(`push:u:${userId}`);
    if (!rl.ok) {
      throw new AppError(
        "RATE_LIMITED",
        "Too many requests. Please wait a moment and try again.",
        {
          retryable: true,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        },
      );
    }
    const now = new Date();
    const row = await deps.db.transaction(async (tx) => {
      // An endpoint belongs to whichever signed-in user registered it last.
      const [saved] = await tx
        .insert(pushSubscriptions)
        .values({
          userId,
          endpoint: p.data.endpoint,
          p256dh: p.data.keys.p256dh,
          auth: p.data.keys.auth,
          platform: p.data.platform,
          lastSeenAt: now,
        })
        .onConflictDoUpdate({
          target: pushSubscriptions.endpoint,
          set: {
            userId,
            p256dh: p.data.keys.p256dh,
            auth: p.data.keys.auth,
            platform: p.data.platform,
            revokedAt: null,
            // A re-assigned endpoint counts as new for the 5-subscription cap.
            createdAt: now,
            lastSeenAt: now,
          },
        })
        .returning({
          id: pushSubscriptions.id,
          platform: pushSubscriptions.platform,
          createdAt: pushSubscriptions.createdAt,
        });
      // Keep the user's newest subscriptions; the oldest beyond the cap are removed.
      const mine = await tx
        .select({ id: pushSubscriptions.id })
        .from(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.userId, userId),
            isNull(pushSubscriptions.revokedAt),
          ),
        )
        .orderBy(desc(pushSubscriptions.createdAt));
      const extra = mine.slice(MAX_SUBSCRIPTIONS).map((x) => x.id);
      if (extra.length > 0)
        await tx
          .delete(pushSubscriptions)
          .where(inArray(pushSubscriptions.id, extra));
      await audit(tx, {
        actorUserId: userId,
        actorRole: actor.user.role,
        action: "push.subscribe",
        outcome: "ok",
        resourceType: "push_subscription",
        resourceId: saved!.id,
        requestId: actor.requestId,
        ipHash: actor.ipHash,
      });
      return saved!;
    });
    const out = PushSubscriptionResponse.parse({
      id: row.id,
      platform: row.platform,
      createdAt: row.createdAt.toISOString(),
    });
    return c.json(out, 201);
  });

  r.delete("/push/subscriptions/:id", async (c) => {
    const id = idParam(c.req.param("id"));
    const actor = actorOf(c, secret);
    const userId = actor.user.id;
    await deps.db.transaction(async (tx) => {
      // Rows are always filtered by the caller's own user id, so no can() check is needed.
      const gone = await tx
        .delete(pushSubscriptions)
        .where(
          and(
            eq(pushSubscriptions.id, id),
            eq(pushSubscriptions.userId, userId),
          ),
        )
        .returning({ id: pushSubscriptions.id });
      if (gone.length === 0) throw new AppError("NOT_FOUND", "Not found.");
      await audit(tx, {
        actorUserId: userId,
        actorRole: actor.user.role,
        action: "push.unsubscribe",
        outcome: "ok",
        resourceType: "push_subscription",
        resourceId: id,
        requestId: actor.requestId,
        ipHash: actor.ipHash,
      });
    });
    return c.body(null, 204);
  });

  return r;
}
