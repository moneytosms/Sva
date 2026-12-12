import {
  AdminProviderRoute,
  AdminProviderRoutesResponse,
  AnyUuid,
  CreateProviderRouteRequest,
  PatchProviderRouteRequest,
  ProviderProbeResponse,
  ProviderRouteActionRequest,
  RotateProviderCredentialRequest,
} from "@sva/contracts";
import {
  providerCredentials,
  providerRouteVersions,
  providerRoutes as routeTable,
} from "@sva/db";
import { and, asc, count, eq, sql } from "drizzle-orm";
import { Hono, type Context, type Next } from "hono";
import type { AppEnv } from "../app";
import { audit } from "../audit";
import { can } from "../authz/can";
import { PROBE_OVERHEAD_MS, probeRoute } from "../clients/processing";
import type { DbTx } from "../dbtx";
import type { AppDeps } from "../deps";
import { getEnv, type ServerEnv } from "../env";
import { AppError } from "../errors";
import { checkDestination, parseApprovedHosts } from "../providers/destination";
import { loadKek, seal } from "../providers/secrets";
import { rateLimit } from "../ratelimit";
import { adminOnly } from "./admin";
import { actorOf } from "./subjects";

// The list contract caps the response at this many routes.
const MAX_ROUTES = 50;

type ProviderEnv = Pick<ServerEnv, "SVA_PROVIDER_HOSTS" | "SVA_PROVIDER_KEK"> &
  Partial<Pick<ServerEnv, "SVA_INTERNAL_TOKEN" | "API_INTERNAL_URL">>;
type Row = typeof routeTable.$inferSelect;
type Config = ReturnType<typeof CreateProviderRouteRequest.parse>;

// A probe result describes one config and key, so changing either discards it.
const NO_PROBE = {
  lastProbeAt: null,
  lastProbeOk: null,
  lastProbeLatencyMs: null,
  lastProbeCode: null,
};

const invalid = () =>
  new AppError("INVALID_INPUT", "Some details were not valid.");
const notFound = () => new AppError("NOT_FOUND", "Not found.");

async function body<T>(
  c: Context<AppEnv>,
  schema: {
    safeParse(v: unknown): { success: true; data: T } | { success: false };
  },
): Promise<T> {
  const p = schema.safeParse(await c.req.json().catch(() => null));
  if (!p.success) throw invalid();
  return p.data;
}

function routeId(c: Context<AppEnv>): string {
  const p = AnyUuid.safeParse(c.req.param("id"));
  if (!p.success) throw notFound();
  return p.data;
}

// The config that is versioned: everything an admin types, never the credential.
export const configOf = (row: Row): Config =>
  CreateProviderRouteRequest.parse({
    name: row.name,
    kind: row.kind,
    capability: row.capability,
    baseUrl: row.baseUrl,
    model: row.model,
    upstream: row.upstream,
    limits: row.limits,
    policy: row.policy,
    monthlyBudgetPaise: row.monthlyBudgetPaise,
  });

const wire = (row: Row, rotatedAt: Date | null) =>
  AdminProviderRoute.parse({
    ...configOf(row),
    id: row.id,
    status: row.status,
    version: row.version,
    hasCredential: row.credentialId !== null,
    credentialRotatedAt: rotatedAt?.toISOString() ?? null,
    spentPaise: row.spentPaise,
    lastProbe: row.lastProbeAt
      ? {
          at: row.lastProbeAt.toISOString(),
          ok: row.lastProbeOk,
          latencyMs: row.lastProbeLatencyMs,
          code: row.lastProbeCode,
        }
      : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });

// Locked so concurrent changes cannot reuse a version or orphan a credential.
async function lockRoute(tx: DbTx, id: string): Promise<Row> {
  const [row] = await tx
    .select()
    .from(routeTable)
    .where(eq(routeTable.id, id))
    .for("update");
  if (!row) throw notFound();
  return row;
}

async function saveRoute(
  tx: DbTx,
  id: string,
  set: Partial<typeof routeTable.$inferInsert>,
): Promise<Row> {
  const [row] = await tx
    .update(routeTable)
    .set(set)
    .where(eq(routeTable.id, id))
    .returning();
  if (!row) throw notFound();
  return row;
}

const snapshot = (tx: DbTx, row: Row) =>
  tx
    .insert(providerRouteVersions)
    .values({ routeId: row.id, version: row.version, snapshot: configOf(row) });

// A changed config is a new version that must be probed again before enabling.
// A key and a data policy review belong to one provider, so a new host or kind discards both.
async function newVersion(tx: DbTx, from: Row, config: Config) {
  const moved =
    config.kind !== from.kind ||
    new URL(config.baseUrl).host !== new URL(from.baseUrl).host;
  const dropped = moved ? from.credentialId : null;
  const row = await saveRoute(tx, from.id, {
    ...config,
    ...(moved ? { policy: { ...config.policy, reviewedOn: null } } : {}),
    ...NO_PROBE,
    ...(dropped ? { credentialId: null } : {}),
    status: "disabled",
    version: from.version + 1,
  });
  if (dropped) {
    await tx
      .delete(providerCredentials)
      .where(eq(providerCredentials.id, dropped));
  }
  await snapshot(tx, row);
  return { row, credentialDropped: dropped !== null };
}

export function providerRoutes(
  deps: AppDeps,
  secret: string,
  env: () => ProviderEnv = getEnv,
): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  const mayManage = async (c: Context<AppEnv>, next: Next) => {
    if (!(await can(deps.db, c.get("user"), "admin.manage"))) throw notFound();
    await next();
  };
  r.use("/admin/providers/*", adminOnly, mayManage);

  const destinationOf = (url: string) =>
    checkDestination(url, parseApprovedHosts(env().SVA_PROVIDER_HOSTS));

  const checkUrl = (url: string) => {
    const res = destinationOf(url);
    // The reason enum only: the submitted URL is never echoed.
    if (!res.ok) throw new AppError("INVALID_INPUT", res.reason);
  };

  const record = (
    tx: DbTx,
    c: Context<AppEnv>,
    action: string,
    row: Row,
    meta: Record<string, string | number | boolean> = {},
  ) => {
    const a = actorOf(c, secret);
    return audit(tx, {
      actorUserId: a.user.id,
      actorRole: "admin",
      requestId: a.requestId ?? null,
      ipHash: a.ipHash,
      action: `admin.provider_${action}`,
      outcome: "ok",
      resourceType: "provider_route",
      resourceId: row.id,
      meta: { version: row.version, ...meta },
    });
  };

  const rotatedAt = async (tx: DbTx, row: Row): Promise<Date | null> => {
    if (!row.credentialId) return null;
    const [cred] = await tx
      .select({ rotatedAt: providerCredentials.rotatedAt })
      .from(providerCredentials)
      .where(eq(providerCredentials.id, row.credentialId));
    return cred?.rotatedAt ?? null;
  };

  r.get("/admin/providers", async (c) => {
    // Only rotatedAt is read from the credential table, never the sealed key.
    const rows = await deps.db
      .select({ route: routeTable, rotatedAt: providerCredentials.rotatedAt })
      .from(routeTable)
      .leftJoin(
        providerCredentials,
        eq(routeTable.credentialId, providerCredentials.id),
      )
      .orderBy(asc(routeTable.createdAt), asc(routeTable.id));
    return c.json(
      AdminProviderRoutesResponse.parse({
        routes: rows.map((x) => wire(x.route, x.rotatedAt)),
      }),
    );
  });

  r.post("/admin/providers", async (c) => {
    const config = await body(c, CreateProviderRouteRequest);
    checkUrl(config.baseUrl);
    const createdBy = actorOf(c, secret).user.id;
    const row = await deps.db.transaction(async (tx) => {
      // No row to lock yet, so serialise creates or two could both pass the cap.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('provider_routes_cap'))`,
      );
      const [total] = await tx.select({ n: count() }).from(routeTable);
      if ((total?.n ?? 0) >= MAX_ROUTES)
        throw new AppError("CONFLICT", "No more routes can be added.");
      const [saved] = await tx
        .insert(routeTable)
        .values({ ...config, status: "disabled", version: 1, createdBy })
        .returning();
      if (!saved)
        throw new AppError("INTERNAL_ERROR", "The route could not be saved.");
      await snapshot(tx, saved);
      await record(tx, c, "create", saved, {
        kind: saved.kind,
        capability: saved.capability,
      });
      return saved;
    });
    return c.json(wire(row, null));
  });

  r.patch("/admin/providers/:id", async (c) => {
    const id = routeId(c);
    const patch = await body(c, PatchProviderRouteRequest);
    if (patch.baseUrl !== undefined) checkUrl(patch.baseUrl);
    const out = await deps.db.transaction(async (tx) => {
      const from = await lockRoute(tx, id);
      const { row, credentialDropped } = await newVersion(tx, from, {
        ...configOf(from),
        ...patch,
      });
      await record(tx, c, "update", row, { credentialDropped });
      return wire(row, await rotatedAt(tx, row));
    });
    return c.json(out);
  });

  r.put(
    "/admin/providers/:id/credential",
    rateLimit({
      keyPrefix: "provider_credential",
      max: 5,
      windowMs: 60_000,
      keyFn: (c) => (c.get("user") as { id: string }).id,
    }),
    async (c) => {
      const id = routeId(c);
      const { key } = await body(c, RotateProviderCredentialRequest);
      const kek = loadKek(env().SVA_PROVIDER_KEK);
      if (!kek)
        throw new AppError(
          "PROVIDER_UNAVAILABLE",
          "Credential storage is not configured.",
        );
      const sealed = seal(key, kek);
      await deps.db.transaction(async (tx) => {
        const from = await lockRoute(tx, id);
        let credentialId = from.credentialId;
        if (credentialId) {
          await tx
            .update(providerCredentials)
            .set({ ...sealed, rotatedAt: new Date() })
            .where(eq(providerCredentials.id, credentialId));
        } else {
          const [cred] = await tx
            .insert(providerCredentials)
            .values(sealed)
            .returning({ id: providerCredentials.id });
          if (!cred)
            throw new AppError(
              "INTERNAL_ERROR",
              "The credential could not be saved.",
            );
          credentialId = cred.id;
        }
        // An unprobed key must never serve traffic.
        const row = await saveRoute(tx, id, {
          ...NO_PROBE,
          credentialId,
          status: "disabled",
        });
        await record(tx, c, "credential_rotate", row);
      });
      return c.body(null, 204);
    },
  );

  r.post("/admin/providers/:id/probe", async (c) => {
    const id = routeId(c);
    const probed = await deps.db.transaction(async (tx) => {
      const row = await lockRoute(tx, id);
      return { row, rotatedAt: await rotatedAt(tx, row) };
    });
    const { credentialId, version } = probed.row;
    if (!credentialId)
      throw new AppError("CONFLICT", "Add a credential first.");
    const { SVA_INTERNAL_TOKEN, API_INTERNAL_URL } = env();
    const token = SVA_INTERNAL_TOKEN?.trim();
    if (!token || !API_INTERNAL_URL)
      throw new AppError(
        "PROVIDER_UNAVAILABLE",
        "Route testing is not configured.",
      );
    // No lock is held here: the processing service reads the catalogue back from us.
    // The approved list may have shrunk since the route was saved: then nothing is sent.
    const result = destinationOf(probed.row.baseUrl).ok
      ? await probeRoute(
          API_INTERNAL_URL,
          token,
          { routeId: id, version },
          configOf(probed.row).limits.timeoutMs + PROBE_OVERHEAD_MS,
        )
      : { ok: false, latencyMs: null, code: "destination_rejected" as const };
    const stored = await deps.db.transaction(async (tx) => {
      const row = await lockRoute(tx, id);
      // A late result must not describe a changed config or a replaced key.
      const same =
        row.version === version &&
        row.credentialId === credentialId &&
        (await rotatedAt(tx, row))?.getTime() === probed.rotatedAt?.getTime();
      if (same) {
        await saveRoute(tx, id, {
          lastProbeAt: new Date(),
          lastProbeOk: result.ok,
          lastProbeLatencyMs: result.latencyMs,
          lastProbeCode: result.code,
        });
      }
      await record(tx, c, "probe", row, {
        version,
        ok: result.ok,
        code: result.code,
        stored: same,
      });
      return same;
    });
    if (!stored)
      throw new AppError(
        "CONFLICT",
        "The route changed during the test. Run it again.",
      );
    return c.json(ProviderProbeResponse.parse(result));
  });

  r.post("/admin/providers/:id/action", async (c) => {
    const id = routeId(c);
    const { action, toVersion } = await body(c, ProviderRouteActionRequest);
    const out = await deps.db.transaction(async (tx) => {
      const from = await lockRoute(tx, id);
      let row: Row;
      if (action === "rollback") {
        if (toVersion === null) throw invalid();
        const [old] = await tx
          .select({ snapshot: providerRouteVersions.snapshot })
          .from(providerRouteVersions)
          .where(
            and(
              eq(providerRouteVersions.routeId, id),
              eq(providerRouteVersions.version, toVersion),
            ),
          );
        if (!old) throw notFound();
        const restored = CreateProviderRouteRequest.parse(old.snapshot);
        // The approved list may have shrunk since that version was saved.
        checkUrl(restored.baseUrl);
        const next = await newVersion(tx, from, restored);
        row = next.row;
        await record(tx, c, action, row, {
          toVersion,
          credentialDropped: next.credentialDropped,
        });
      } else {
        if (action === "enable") {
          if (!from.credentialId)
            throw new AppError("CONFLICT", "Add a credential first.");
          if (from.lastProbeOk !== true)
            throw new AppError("CONFLICT", "Run a passing test first.");
          if (configOf(from).policy.reviewedOn === null)
            throw new AppError("CONFLICT", "Review the data policy first.");
        }
        row = await saveRoute(tx, id, {
          status: action === "enable" ? "enabled" : "disabled",
        });
        await record(tx, c, action, row);
      }
      return wire(row, await rotatedAt(tx, row));
    });
    return c.json(out);
  });

  return r;
}
