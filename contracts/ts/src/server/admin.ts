import { z } from "zod";
import { AnyUuid, Instant, NonNegInt, Role, ServerLocale, cpText } from "./common";

// Admins see accounts, delivery counts and audit metadata; never health data or message content.
export const AdminAccountItem = z.strictObject({
  id: AnyUuid,
  email: z.email().max(254),
  name: cpText(1, 80).nullable(),
  role: Role,
  banned: z.boolean(),
  createdAt: Instant,
  channels: z.strictObject({ telegram: z.boolean(), push: z.boolean() }),
});

const Cursor = z.string().min(1).max(200).regex(/^[A-Za-z0-9_-]+$/);

export const AdminAccountsResponse = z.strictObject({
  accounts: z.array(AdminAccountItem).max(200),
  nextCursor: Cursor.nullable(),
});

export const AdminOutboxStatsResponse = z.strictObject({
  byStatus: z.strictObject({
    pending: NonNegInt,
    sending: NonNegInt,
    sent: NonNegInt,
    failed: NonNegInt,
    dead: NonNegInt,
    cancelled: NonNegInt,
  }),
  byChannel: z.strictObject({
    telegram: NonNegInt,
    push: NonNegInt,
    email: NonNegInt,
    whatsapp: NonNegInt,
    sms: NonNegInt,
  }),
  oldestPendingAt: Instant.nullable(),
  generatedAt: Instant,
  channels: z
    .strictObject({ push: z.boolean(), telegram: z.boolean(), whatsappDemo: z.boolean() })
    .optional(),
});

const FlagKey = z.string().regex(/^[a-z][a-z0-9_]{1,40}$/);

export const AdminFeatureFlag = z.strictObject({
  key: FlagKey,
  enabled: z.boolean(),
  description: cpText(1, 200).nullable(),
  updatedAt: Instant,
});

export const AdminFlagsResponse = z.strictObject({ flags: z.array(AdminFeatureFlag).max(50) });

export const PatchFeatureFlagRequest = z.strictObject({ key: FlagKey, enabled: z.boolean() });

export const AdminInviteRequest = z.strictObject({
  email: z.email().max(254),
  locale: ServerLocale,
});

export const AdminInviteResponse = z.strictObject({ sent: z.literal(true) });

export const ServiceState = z.enum(["ok", "unavailable"]);

export const AdminHealthResponse = z.strictObject({
  db: ServiceState,
  api: ServiceState,
  uptimeSeconds: NonNegInt,
  memory: z.strictObject({ totalBytes: NonNegInt, freeBytes: NonNegInt }),
  disk: z.strictObject({ totalBytes: NonNegInt, freeBytes: NonNegInt }).nullable(),
  generatedAt: Instant,
});

export const AdminAuditItem = z.strictObject({
  id: AnyUuid,
  at: Instant,
  actorUserId: AnyUuid.nullable(),
  actorRole: Role.nullable(),
  action: z.string().max(64).regex(/^[a-z_]+(\.[a-z_]+)+$/),
  subjectId: AnyUuid.nullable(),
  resourceType: z.string().max(40).regex(/^[a-z_]+$/).nullable(),
  resourceId: z.string().max(64).regex(/^[A-Za-z0-9_-]+$/).nullable(),
  outcome: z.enum(["ok", "denied", "error"]),
});

export const AdminAuditResponse = z.strictObject({
  items: z.array(AdminAuditItem).max(200),
  nextCursor: Cursor.nullable(),
});
