import {
  AdminAccountsResponse,
  AdminAuditItem,
  AdminAuditResponse,
  AdminFeatureFlag,
  AdminFlagsResponse,
  AdminHealthResponse,
  AdminInviteRequest,
  AdminInviteResponse,
  AdminOutboxStatsResponse,
  PatchFeatureFlagRequest,
} from "@sva/contracts";
import {
  DEFAULT_FEATURE_FLAGS,
  auditLog,
  featureFlags,
  notificationOutbox,
  pushSubscriptions,
  seedFeatureFlags,
  telegramLinks,
  user,
} from "@sva/db";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  min,
  or,
  sql,
} from "drizzle-orm";
import { Hono, type Context, type Next } from "hono";
import fs from "node:fs";
import os from "node:os";
import type { AppEnv } from "../app";
import { audit } from "../audit";
import type { AppDeps } from "../deps";
import { AppError } from "../errors";
import { outboxStats } from "../notify/outbox";
import { actorOf } from "./subjects";

const ACCOUNT_PAGE = 50;
const AUDIT_PAGE = 100;
const API_PROBE_MS = 2000;
const CURSOR = /^[A-Za-z0-9_-]{1,200}$/;
const OUTBOX_STATUSES = [
  "pending",
  "sending",
  "sent",
  "failed",
  "dead",
  "cancelled",
] as const;
const OUTBOX_CHANNELS = [
  "telegram",
  "push",
  "email",
  "whatsapp",
  "sms",
] as const;

type ServiceState = "ok" | "unavailable";

const invalid = () =>
  new AppError("INVALID_INPUT", "Some details were not valid.");

// Non-admins get 404, not 403, so the console's existence is not revealed.
export async function adminOnly(c: Context<AppEnv>, next: Next): Promise<void> {
  c.header("Cache-Control", "no-store");
  const u = c.get("user");
  if (!u) throw new AppError("UNAUTHENTICATED", "Please sign in.");
  if (u.role !== "admin") throw new AppError("NOT_FOUND", "Not found.");
  await next();
}

function cursorParam(c: Context<AppEnv>): string | null {
  const raw = c.req.query("cursor");
  if (raw === undefined || raw === "") return null;
  if (!CURSOR.test(raw)) throw invalid();
  return raw;
}

const probe = async (url: string | undefined): Promise<ServiceState> => {
  if (!url) return "unavailable";
  try {
    const res = await fetch(`${url}/health`, {
      signal: AbortSignal.timeout(API_PROBE_MS),
    });
    await res.body?.cancel();
    return res.ok ? "ok" : "unavailable";
  } catch {
    return "unavailable";
  }
};

const diskUsage = (): { totalBytes: number; freeBytes: number } | null => {
  try {
    const s = fs.statfsSync("/");
    return {
      totalBytes: Number(s.blocks) * Number(s.bsize),
      freeBytes: Number(s.bavail) * Number(s.bsize),
    };
  } catch {
    return null;
  }
};

export function adminRoutes(deps: AppDeps, secret: string): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  r.use("/admin", adminOnly);
  r.use("/admin/*", adminOnly);

  r.get("/admin/accounts", async (c) => {
    const cursor = cursorParam(c);
    // Cursor is a row position, so a missing cursor row is a bad request, not an empty page.
    const cursorRow = cursor
      ? (
          await deps.db
            .select({ id: user.id })
            .from(user)
            .where(eq(user.id, cursor))
            .limit(1)
        )[0]
      : undefined;
    if (cursor && !cursorRow) throw invalid();
    // Erased accounts carry a placeholder email and are not listed.
    const cur = sql`(select ${user.createdAt} from ${user} where ${user.id} = ${cursor})`;
    const after = cursor
      ? or(
          lt(user.createdAt, cur),
          and(eq(user.createdAt, cur), lt(user.id, cursor)),
        )
      : undefined;
    const rows = await deps.db
      .select({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        banned: user.banned,
        createdAt: user.createdAt,
      })
      .from(user)
      .where(and(isNull(user.deletedAt), after))
      .orderBy(desc(user.createdAt), desc(user.id))
      .limit(ACCOUNT_PAGE + 1);
    const page = rows.slice(0, ACCOUNT_PAGE);
    const ids = page.map((r) => r.id);
    const telegram = new Set<string>();
    const push = new Set<string>();
    if (ids.length > 0) {
      const tg = await deps.db
        .select({ userId: telegramLinks.userId })
        .from(telegramLinks)
        .where(
          and(
            inArray(telegramLinks.userId, ids),
            isNull(telegramLinks.unlinkedAt),
          ),
        );
      for (const t of tg) telegram.add(t.userId);
      const pu = await deps.db
        .select({ userId: pushSubscriptions.userId })
        .from(pushSubscriptions)
        .where(
          and(
            inArray(pushSubscriptions.userId, ids),
            isNull(pushSubscriptions.revokedAt),
          ),
        );
      for (const p of pu) push.add(p.userId);
    }
    const body = AdminAccountsResponse.parse({
      accounts: page.map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name || null,
        role: r.role === "admin" ? "admin" : "user",
        banned: r.banned === true,
        createdAt: r.createdAt.toISOString(),
        channels: { telegram: telegram.has(r.id), push: push.has(r.id) },
      })),
      nextCursor:
        rows.length > ACCOUNT_PAGE ? (page[page.length - 1]?.id ?? null) : null,
    });
    return c.json(body);
  });

  r.post("/admin/invites", async (c) => {
    const p = AdminInviteRequest.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!p.success) throw invalid();
    const mailer = deps.mailer;
    if (!mailer)
      throw new AppError("PROVIDER_UNAVAILABLE", "Email is not configured.");
    const link = deps.admin?.appOrigin ? `${deps.admin.appOrigin}/` : "/";
    try {
      await mailer.sendInvite(p.data.email, link, p.data.locale);
    } catch {
      // The address is not logged or echoed back.
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "The invite could not be sent.",
      );
    }
    const a = actorOf(c, secret);
    await deps.db.transaction((tx) =>
      audit(tx, {
        actorUserId: a.user.id,
        actorRole: "admin",
        requestId: a.requestId ?? null,
        ipHash: a.ipHash,
        action: "admin.invite",
        outcome: "ok",
        meta: { locale: p.data.locale },
      }),
    );
    return c.json(AdminInviteResponse.parse({ sent: true }));
  });

  r.get("/admin/outbox-stats", async (c) => {
    const rows = await outboxStats(deps.db);
    const byStatus = Object.fromEntries(
      OUTBOX_STATUSES.map((s) => [s, 0]),
    ) as Record<(typeof OUTBOX_STATUSES)[number], number>;
    const byChannel = Object.fromEntries(
      OUTBOX_CHANNELS.map((ch) => [ch, 0]),
    ) as Record<(typeof OUTBOX_CHANNELS)[number], number>;
    for (const r of rows) {
      if (r.status in byStatus)
        byStatus[r.status as (typeof OUTBOX_STATUSES)[number]] += r.count;
      if (r.channel in byChannel)
        byChannel[r.channel as (typeof OUTBOX_CHANNELS)[number]] += r.count;
    }
    const [oldest] = await deps.db
      .select({ at: min(notificationOutbox.createdAt) })
      .from(notificationOutbox)
      .where(eq(notificationOutbox.status, "pending"));
    return c.json(
      AdminOutboxStatsResponse.parse({
        byStatus,
        byChannel,
        oldestPendingAt: oldest?.at ? new Date(oldest.at).toISOString() : null,
        generatedAt: new Date().toISOString(),
        channels: {
          push: false,
          telegram: false,
          whatsappDemo: deps.admin?.whatsappDemoConfigured ?? false,
        },
      }),
    );
  });

  r.get("/admin/health", async (c) => {
    let dbState: ServiceState = "ok";
    try {
      await deps.db.execute(sql`select 1`);
    } catch {
      dbState = "unavailable";
    }
    const api = await probe(deps.admin?.apiInternalUrl);
    return c.json(
      AdminHealthResponse.parse({
        db: dbState,
        api,
        uptimeSeconds: Math.floor(process.uptime()),
        memory: { totalBytes: os.totalmem(), freeBytes: os.freemem() },
        disk: diskUsage(),
        generatedAt: new Date().toISOString(),
      }),
    );
  });

  r.get("/admin/audit", async (c) => {
    const cursor = cursorParam(c);
    if (cursor) {
      const [found] = await deps.db
        .select({ id: auditLog.id })
        .from(auditLog)
        .where(eq(auditLog.id, cursor))
        .limit(1);
      if (!found) throw invalid();
    }
    const cur = sql`(select ${auditLog.at} from ${auditLog} where ${auditLog.id} = ${cursor})`;
    const after = cursor
      ? or(
          lt(auditLog.at, cur),
          and(eq(auditLog.at, cur), lt(auditLog.id, cursor)),
        )
      : undefined;
    // Only the columns the console shows: never ipHash, meta or requestId.
    const rows = await deps.db
      .select({
        id: auditLog.id,
        at: auditLog.at,
        actorUserId: auditLog.actorUserId,
        actorRole: auditLog.actorRole,
        action: auditLog.action,
        subjectId: auditLog.subjectId,
        resourceType: auditLog.resourceType,
        resourceId: auditLog.resourceId,
        outcome: auditLog.outcome,
      })
      .from(auditLog)
      .where(after)
      .orderBy(desc(auditLog.at), desc(auditLog.id))
      .limit(AUDIT_PAGE + 1);
    const page = rows.slice(0, AUDIT_PAGE);
    const items = page.flatMap((r) => {
      const item = { ...r, at: r.at.toISOString() };
      const ok = AdminAuditItem.safeParse(item);
      if (ok.success) return [ok.data];
      // Old rows may hold values the contract rejects; blank those fields rather than fail the page.
      const blanked = AdminAuditItem.safeParse({
        ...item,
        actorUserId: null,
        subjectId: null,
        resourceType: null,
        resourceId: null,
      });
      return blanked.success ? [blanked.data] : [];
    });
    return c.json(
      AdminAuditResponse.parse({
        items,
        nextCursor:
          rows.length > AUDIT_PAGE ? (page[page.length - 1]?.id ?? null) : null,
      }),
    );
  });

  const flagJson = (f: {
    key: string;
    enabled: boolean;
    description: string | null;
    updatedAt: Date;
  }) => ({
    key: f.key,
    enabled: f.enabled,
    description: f.description,
    updatedAt: f.updatedAt.toISOString(),
  });

  r.get("/admin/flags", async (c) => {
    await seedFeatureFlags(deps.db);
    const rows = await deps.db
      .select()
      .from(featureFlags)
      .where(
        inArray(
          featureFlags.key,
          DEFAULT_FEATURE_FLAGS.map((f) => f.key),
        ),
      )
      .orderBy(asc(featureFlags.key));
    return c.json(AdminFlagsResponse.parse({ flags: rows.map(flagJson) }));
  });

  r.patch("/admin/flags", async (c) => {
    const p = PatchFeatureFlagRequest.safeParse(
      await c.req.json().catch(() => null),
    );
    if (!p.success) throw invalid();
    const def = DEFAULT_FEATURE_FLAGS.find((f) => f.key === p.data.key);
    if (!def) throw new AppError("NOT_FOUND", "Not found.");
    const a = actorOf(c, secret);
    const { key, enabled } = p.data;
    const row = await deps.db.transaction(async (tx) => {
      const [saved] = await tx
        .insert(featureFlags)
        .values({
          key,
          enabled,
          description: def.description,
          updatedBy: a.user.id,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: featureFlags.key,
          set: { enabled, updatedBy: a.user.id, updatedAt: new Date() },
        })
        .returning();
      await audit(tx, {
        actorUserId: a.user.id,
        actorRole: "admin",
        requestId: a.requestId ?? null,
        ipHash: a.ipHash,
        action: "admin.flag_update",
        outcome: "ok",
        resourceType: "feature_flag",
        resourceId: key,
        meta: { enabled },
      });
      return saved;
    });
    if (!row)
      throw new AppError("INTERNAL_ERROR", "The flag could not be saved.");
    return c.json(AdminFeatureFlag.parse(flagJson(row)));
  });

  return r;
}
