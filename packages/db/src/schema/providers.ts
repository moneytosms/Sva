import { sql } from "drizzle-orm";
import { bigint, boolean, check, integer, jsonb, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { bytea, createdAt, inList, pk, tstz, updatedAt } from "./common";

export const PROVIDER_KINDS = ["openai_compatible", "openrouter", "groq", "gemini", "sarvam"] as const;
export const PROVIDER_CAPABILITIES = ["intent", "extraction", "stt_short", "stt_long", "tts"] as const;
export const PROVIDER_ROUTE_STATUSES = ["disabled", "enabled"] as const;

// AES-256-GCM ciphertext of a provider key. The key-encryption key is SVA_PROVIDER_KEK,
// held only in server env. Decrypted only by the processing service, over the internal
// network, and never returned by any API.
export const providerCredentials = pgTable("provider_credentials", {
  id: pk(),
  ciphertext: bytea("ciphertext").notNull(),
  iv: bytea("iv").notNull(),
  tag: bytea("tag").notNull(),
  keyVersion: integer("key_version").notNull().default(1),
  createdAt: createdAt(),
  rotatedAt: tstz("rotated_at"),
});

// Route metadata only. No column can hold a key; the credential is referenced by id.
// limits and policy are config JSON, never health content.
export const providerRoutes = pgTable(
  "provider_routes",
  {
    id: pk(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    capability: text("capability").notNull(),
    baseUrl: text("base_url").notNull(),
    model: text("model").notNull(),
    upstream: text("upstream"),
    status: text("status").notNull().default("disabled"),
    version: integer("version").notNull().default(1),
    credentialId: uuid("credential_id").references(() => providerCredentials.id),
    limits: jsonb("limits").notNull(),
    policy: jsonb("policy").notNull(),
    monthlyBudgetPaise: bigint("monthly_budget_paise", { mode: "number" }).notNull().default(0),
    spentMonth: text("spent_month"),
    spentPaise: bigint("spent_paise", { mode: "number" }).notNull().default(0),
    lastProbeAt: tstz("last_probe_at"),
    lastProbeOk: boolean("last_probe_ok"),
    lastProbeLatencyMs: integer("last_probe_latency_ms"),
    lastProbeCode: text("last_probe_code"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("provider_routes_name_check", sql`char_length("name") BETWEEN 1 AND 60`),
    check("provider_routes_kind_check", inList(`"kind"`, PROVIDER_KINDS)),
    check("provider_routes_capability_check", inList(`"capability"`, PROVIDER_CAPABILITIES)),
    check("provider_routes_status_check", inList(`"status"`, PROVIDER_ROUTE_STATUSES)),
  ],
);

// Snapshot of a route's config (no credential) at each version, for audit and rollback.
export const providerRouteVersions = pgTable(
  "provider_route_versions",
  {
    routeId: uuid("route_id")
      .notNull()
      .references(() => providerRoutes.id),
    version: integer("version").notNull(),
    snapshot: jsonb("snapshot").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.routeId, t.version] })],
);
