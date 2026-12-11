import "@/lib/zodConfig";
import {
  AdminAccountsResponse,
  AdminAuditResponse,
  AdminFeatureFlag,
  AdminFlagsResponse,
  AdminHealthResponse,
  AdminInviteResponse,
  AdminOutboxStatsResponse,
  ServerLocale,
} from "@sva/contracts";
import { z } from "zod";
import { type AccountResult, type AccountUser, accountFetch } from "./client";
import type { ApiPath } from "@/lib/platform/api";
import type { AccountStatus } from "./useAccount";

// Admin data is fetched fresh and never cached or stored.

export type AdminHealth = z.infer<typeof AdminHealthResponse>;
export type AdminOutboxStats = z.infer<typeof AdminOutboxStatsResponse>;
export type AdminFlag = z.infer<typeof AdminFeatureFlag>;
export type AdminAccounts = z.infer<typeof AdminAccountsResponse>;
export type AdminAudit = z.infer<typeof AdminAuditResponse>;

// The static page must not call admin APIs until the account says admin.
export function canLoadAdmin(status: AccountStatus, user: AccountUser | null): boolean {
  return status === "signed_in" && user?.role === "admin";
}

const withCursor = (path: ApiPath, cursor?: string | null): ApiPath =>
  cursor ? `${path}?cursor=${encodeURIComponent(cursor)}` : path;

export function getAdminHealth(signal?: AbortSignal): Promise<AccountResult<AdminHealth>> {
  return accountFetch("/api/v1/admin/health", AdminHealthResponse, { signal });
}

export function getAdminOutboxStats(signal?: AbortSignal): Promise<AccountResult<AdminOutboxStats>> {
  return accountFetch("/api/v1/admin/outbox-stats", AdminOutboxStatsResponse, { signal });
}

export function getAdminFlags(signal?: AbortSignal): Promise<AccountResult<z.infer<typeof AdminFlagsResponse>>> {
  return accountFetch("/api/v1/admin/flags", AdminFlagsResponse, { signal });
}

export function setAdminFlag(key: string, enabled: boolean, signal?: AbortSignal): Promise<AccountResult<AdminFlag>> {
  return accountFetch("/api/v1/admin/flags", AdminFeatureFlag, { method: "PATCH", body: { key, enabled }, signal });
}

export function getAdminAccounts(cursor?: string | null, signal?: AbortSignal): Promise<AccountResult<AdminAccounts>> {
  return accountFetch(withCursor("/api/v1/admin/accounts", cursor), AdminAccountsResponse, { signal });
}

export function getAdminAudit(cursor?: string | null, signal?: AbortSignal): Promise<AccountResult<AdminAudit>> {
  return accountFetch(withCursor("/api/v1/admin/audit", cursor), AdminAuditResponse, { signal });
}

export function sendAdminInvite(
  email: string,
  locale: z.infer<typeof ServerLocale>,
  signal?: AbortSignal,
): Promise<AccountResult<z.infer<typeof AdminInviteResponse>>> {
  return accountFetch("/api/v1/admin/invites", AdminInviteResponse, { method: "POST", body: { email, locale }, signal });
}
