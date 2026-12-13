// Server-to-server only, mounted at /internal/v1. Caddy proxies only /api/*, and every
// request still needs SVA_INTERNAL_TOKEN. Responses carry provider keys: never log them.
import { createHash, timingSafeEqual } from "node:crypto";
import { AnyUuid, Locale, ProviderCatalogue } from "@sva/contracts";
import { providerCredentials, providerRoutes as routeTable } from "@sva/db";
import { asc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { AppEnv } from "../app";
import { audit } from "../audit";
import type { AppDeps } from "../deps";
import { getEnv, type ServerEnv } from "../env";
import { AppError } from "../errors";
import { checkDestination, parseApprovedHosts } from "../providers/destination";
import { loadKek, open } from "../providers/secrets";
import { configOf } from "./providers";

type InternalEnv = Pick<
  ServerEnv,
  "SVA_INTERNAL_TOKEN" | "SVA_PROVIDER_KEK" | "SVA_PROVIDER_HOSTS"
>;
type Row = typeof routeTable.$inferSelect;

const UsageRequest = z.strictObject({
  routeId: AnyUuid,
  version: z.number().int().min(1),
  paise: z.number().int().min(0).max(1_000_000_000),
});

const KIND_NAMES: Record<string, string> = {
  openrouter: "OpenRouter",
  groq: "Groq",
  gemini: "Google Gemini",
  sarvam: "Sarvam",
};

// Equal-length digests, so neither the token nor its length leaks through timing.
const digest = (s: string) => createHash("sha256").update(s).digest();

const label = (s: string) => Array.from(s).slice(0, 60).join("");

const currentMonth = () => new Date().toISOString().slice(0, 7);
const spentThisMonth = (row: Row) =>
  row.spentMonth === currentMonth() ? row.spentPaise : 0;

function catalogueRoute(row: Row, approved: boolean) {
  const config = configOf(row);
  const provider =
    KIND_NAMES[config.kind] ?? label(new URL(config.baseUrl).hostname);
  return {
    routeId: row.id,
    version: row.version,
    capability: config.capability,
    label: config.name,
    processors: [
      { name: provider, role: "model_provider", region: config.policy.region },
      ...(config.upstream
        ? [{ name: label(config.upstream), role: "upstream", region: null }]
        : []),
    ],
    locales: Locale.options,
    maxPayloadBytes: config.limits.maxPayloadBytes,
    timeoutMs: config.limits.timeoutMs,
    retention: config.policy.retention,
    training: config.policy.training,
    availability: !approved
      ? "policy_blocked"
      : row.status !== "enabled"
        ? "disabled"
        : spentThisMonth(row) > config.monthlyBudgetPaise
          ? "budget_exhausted"
          : "available",
  };
}

export function internalRoutes(
  deps: AppDeps,
  env: () => InternalEnv = getEnv,
): Hono<AppEnv> {
  const r = new Hono<AppEnv>();

  r.use("*", async (c, next) => {
    const token = env().SVA_INTERNAL_TOKEN?.trim();
    const given = c.req.header("authorization") ?? "";
    // 404, not 401: an outsider learns nothing about what is here.
    if (!token || !timingSafeEqual(digest(given), digest(`Bearer ${token}`)))
      throw new AppError("NOT_FOUND", "Not found.");
    await next();
    c.header("Cache-Control", "no-store");
  });

  r.get("/provider-catalogue", async (c) => {
    const rows = await deps.db
      .select({ route: routeTable, sealed: providerCredentials })
      .from(routeTable)
      .leftJoin(
        providerCredentials,
        eq(routeTable.credentialId, providerCredentials.id),
      )
      .orderBy(asc(routeTable.createdAt), asc(routeTable.id));
    const kek = loadKek(env().SVA_PROVIDER_KEK);
    const hosts = parseApprovedHosts(env().SVA_PROVIDER_HOSTS);
    const usable = rows.flatMap<{ route: Row; key: string | null }>(({ route, sealed }) => {
      if (!sealed) return [];
      // The approved list may have shrunk since the route was saved: then no key leaves.
      if (!checkDestination(route.baseUrl, hosts).ok)
        return [{ route, key: null }];
      try {
        if (!kek) throw new Error("secret_unreadable");
        return [{ route, key: open(sealed, kek) }];
      } catch {
        deps.logger.error("provider credential unreadable", {
          meta: { routeId: route.id },
        });
        return [];
      }
    });
    return c.json({
      catalogue: ProviderCatalogue.parse({
        schemaVersion: "1.0",
        // Rises with every saved change to any route; there is no counter column.
        catalogueVersion: Math.max(
          1,
          ...rows.map((x) => x.route.updatedAt.getTime()),
        ),
        routes: usable.map((x) => catalogueRoute(x.route, x.key !== null)),
      }),
      secrets: usable.flatMap(({ route, key }) =>
        key === null
          ? []
          : {
              routeId: route.id,
              version: route.version,
              baseUrl: route.baseUrl,
              model: route.model,
              upstream: route.upstream,
              kind: route.kind,
              key,
            },
      ),
    });
  });

  r.post("/provider-usage", async (c) => {
    const p = UsageRequest.safeParse(await c.req.json().catch(() => null));
    if (!p.success)
      throw new AppError("INVALID_INPUT", "Some details were not valid.");
    // Money already spent counts even if the route has since moved to a new version.
    const { routeId, paise } = p.data;
    await deps.db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(routeTable)
        .where(eq(routeTable.id, routeId))
        .for("update");
      if (!row) throw new AppError("NOT_FOUND", "Not found.");
      const before = spentThisMonth(row);
      const spentPaise = before + paise;
      await tx
        .update(routeTable)
        .set({ spentMonth: currentMonth(), spentPaise })
        .where(eq(routeTable.id, routeId));
      const budget = row.monthlyBudgetPaise;
      if (before <= budget && spentPaise > budget) {
        await audit(tx, {
          actorUserId: null,
          actorRole: null,
          action: "system.provider_budget_exhausted",
          outcome: "ok",
          resourceType: "provider_route",
          resourceId: routeId,
          meta: { version: row.version, spentPaise, budgetPaise: budget },
        });
      }
    });
    return c.body(null, 204);
  });

  return r;
}
