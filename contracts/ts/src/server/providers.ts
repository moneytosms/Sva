import { z } from "zod";
import { AnyUuid, Instant, LocalDate, NonNegInt, cpText } from "./common";

const PosInt = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER);
const HttpsUrl = z.url({ protocol: /^https$/ }).max(300);

export const ProviderKind = z.enum(["openai_compatible", "openrouter", "groq", "gemini", "sarvam"]);

export const ProviderCapability = z.enum(["intent", "extraction", "stt_short", "stt_long", "tts"]);

export const ProviderLimits = z.strictObject({
  timeoutMs: z.number().int().min(1000).max(60_000),
  maxPayloadBytes: z.number().int().min(1).max(10_000_000),
  maxConcurrent: z.number().int().min(1).max(8),
});

export const ProviderPolicy = z.strictObject({
  retention: z.enum(["none", "temporary", "provider_default", "unknown"]),
  retentionDays: z.number().int().min(0).max(365).nullable(),
  training: z.enum(["no", "yes", "unknown"]),
  region: cpText(1, 40).nullable(),
  audienceCleared: z.boolean(),
  reviewedOn: LocalDate.nullable(),
});

export const ProviderProbeCode = z.enum([
  "ok",
  "schema_invalid",
  "timeout",
  "auth_failed",
  "destination_rejected",
  "provider_error",
  "budget_exhausted",
  "policy_blocked",
]);

const ProviderLastProbe = z.strictObject({
  at: Instant,
  ok: z.boolean(),
  latencyMs: NonNegInt.nullable(),
  code: ProviderProbeCode,
});

// Credential secrets are write-only and never returned on any wire route object.
export const AdminProviderRoute = z.strictObject({
  id: AnyUuid,
  name: cpText(1, 60),
  kind: ProviderKind,
  capability: ProviderCapability,
  baseUrl: HttpsUrl,
  model: cpText(1, 120),
  upstream: cpText(1, 120).nullable(),
  status: z.enum(["disabled", "enabled"]),
  version: PosInt,
  hasCredential: z.boolean(),
  credentialRotatedAt: Instant.nullable(),
  limits: ProviderLimits,
  policy: ProviderPolicy,
  monthlyBudgetPaise: NonNegInt,
  spentPaise: NonNegInt,
  lastProbe: ProviderLastProbe.nullable(),
  createdAt: Instant,
  updatedAt: Instant,
});

const RouteInputShape = {
  name: cpText(1, 60),
  kind: ProviderKind,
  capability: ProviderCapability,
  baseUrl: HttpsUrl,
  model: cpText(1, 120),
  upstream: cpText(1, 120).nullable(),
  limits: ProviderLimits,
  policy: ProviderPolicy,
  monthlyBudgetPaise: NonNegInt,
};

export const CreateProviderRouteRequest = z.strictObject(RouteInputShape);

export const PatchProviderRouteRequest = CreateProviderRouteRequest.partial().refine(
  (v) => Object.values(v).some((x) => x !== undefined),
  "at least one field is required",
);

export const RotateProviderCredentialRequest = z.strictObject({
  key: z.string().min(1).max(400).regex(/^[\x20-\x7e]+$/, "must be printable ASCII"),
});

export const ProviderRouteActionRequest = z.strictObject({
  action: z.enum(["enable", "disable", "rollback"]),
  toVersion: PosInt.nullable(),
});

export const AdminProviderRoutesResponse = z.strictObject({
  routes: z.array(AdminProviderRoute).max(50),
});

export const ProviderProbeResponse = z.strictObject({
  ok: z.boolean(),
  latencyMs: NonNegInt.nullable(),
  code: ProviderProbeCode,
});
