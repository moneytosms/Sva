import { ListInboxRelayResponse } from "@sva/contracts";
import { inboxRelay, type Db } from "@sva/db";
import { and, asc, eq, gt, isNull, lte } from "drizzle-orm";
import { Hono } from "hono";
import type { AppEnv } from "../app";
import { requireAuth } from "../auth/middleware";
import type { AppDeps } from "../deps";
import { idParam } from "./subjects";

const PAGE_LIMIT = 50;

export async function expireInboxRelay(db: Db, now: Date): Promise<void> {
  await db.delete(inboxRelay).where(lte(inboxRelay.expiresAt, now));
}

export function inboxRelayRoutes(deps: AppDeps, clock = () => new Date()): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();

  routes.get("/inbox-relay", requireAuth, async (c) => {
    const recipient = c.get("user")!;
    const rows = await deps.db.select().from(inboxRelay).where(and(
      eq(inboxRelay.userId, recipient.id), gt(inboxRelay.expiresAt, clock()), isNull(inboxRelay.claimedAt),
    )).orderBy(asc(inboxRelay.receivedAt), asc(inboxRelay.id)).limit(PAGE_LIMIT);
    return c.json(ListInboxRelayResponse.parse({
      items: rows.map((row) => ({
        id: row.id, source: row.source, kind: row.kind, body: row.body, locale: row.locale,
        receivedAt: row.receivedAt.toISOString(), expiresAt: row.expiresAt.toISOString(),
      })),
    }));
  });

  routes.delete("/inbox-relay/:id", requireAuth, async (c) => {
    const id = idParam(c.req.param("id"));
    await deps.db.delete(inboxRelay).where(and(eq(inboxRelay.id, id), eq(inboxRelay.userId, c.get("user")!.id)));
    return c.body(null, 204);
  });

  return routes;
}
