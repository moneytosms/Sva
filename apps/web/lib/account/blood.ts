import "@/lib/zodConfig";
import {
  BloodRequestDetailResponse, BloodRequestListResponse, BloodRequestSummary,
  CloseBloodRequestResponse, CreateBloodRequest, MeResponse, PatchMeRequest, RequesterBloodRequestView, RespondBloodRequest,
} from "@sva/contracts";
import type { z } from "zod";
import { accountFetch, type AccountErrorCode, type AccountResult } from "./client";

// Create uses bloodGroup, component, units, hospital, district, neededBy and neverPayAcknowledged.
// Requester detail adds counts and acceptedDonors. Donor detail uses myResponse and contact.
// The server resolves contact at reveal time from /me. Create never sends name or phone.
export type RequestSummary = z.infer<typeof BloodRequestSummary>;
export type RequesterView = z.infer<typeof RequesterBloodRequestView>;
export type RequestDetail = z.infer<typeof BloodRequestDetailResponse>;
export type BloodError = AccountErrorCode | "CONTACT_REQUIRED" | "INVALID_TIME";
type Result<T> = { ok: true; value: T } | { ok: false; code: BloodError };
const fail = (code: BloodError): Result<never> => ({ ok: false, code });
const parsed = <T>(r: AccountResult<T>): Result<T> => r.ok ? { ok: true, value: r.data } : fail(r.code);
const hour = 3_600_000;

const requestId = (id: string) => /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/iu.test(id);
const path = (id: string) => `/api/v1/blood-requests/${id}` as const;

export function neededByAllowed(date: string, now = new Date()): boolean {
  const lead = Date.parse(date) - now.getTime();
  return lead >= hour && lead <= 72 * hour;
}

export async function createRequest(input: unknown, signal?: AbortSignal, now = new Date()) {
  if (signal?.aborted) return fail("ABORTED");
  const body = CreateBloodRequest.safeParse(input);
  if (!body.success) return fail("INVALID_INPUT");
  if (!neededByAllowed(body.data.neededBy, now)) return fail("INVALID_TIME");
  return parsed(await accountFetch("/api/v1/blood-requests", BloodRequestSummary, { method: "POST", body: body.data, signal }));
}

export const listMyRequests = (signal?: AbortSignal) =>
  accountFetch("/api/v1/blood-requests", BloodRequestListResponse, { signal }).then(parsed);

export const listDonorRequests = (signal?: AbortSignal) =>
  accountFetch("/api/v1/donor/requests", BloodRequestListResponse, { signal }).then(parsed);

export async function getRequest(id: string, signal?: AbortSignal) {
  if (signal?.aborted) return fail("ABORTED");
  if (!requestId(id)) return fail("NOT_FOUND");
  return parsed(await accountFetch(path(id), BloodRequestDetailResponse, { signal }));
}

export async function respond(id: string, response: "accepted" | "declined", signal?: AbortSignal) {
  if (signal?.aborted) return fail("ABORTED");
  if (!requestId(id)) return fail("NOT_FOUND");
  const body = RespondBloodRequest.safeParse({ response });
  if (!body.success) return fail("INVALID_INPUT");
  return parsed(await accountFetch(`${path(id)}/respond`, BloodRequestSummary, { method: "POST", body: body.data, signal }));
}

export async function closeRequest(id: string, signal?: AbortSignal) {
  if (signal?.aborted) return fail("ABORTED");
  if (!requestId(id)) return fail("NOT_FOUND");
  return parsed(await accountFetch(`${path(id)}/close`, CloseBloodRequestResponse, { method: "POST", signal }));
}

export function contactInput(name: string, rawPhone: string) {
  const phone = rawPhone.trim().replace(/[ ()-]/gu, "");
  const fields = { name: name.trim(), phone: /^\d{10}$/u.test(phone) ? `+91${phone}` : phone };
  return PatchMeRequest.safeParse(fields);
}

export async function saveBloodContact(name: string, phone: string, signal?: AbortSignal) {
  if (signal?.aborted) return fail("ABORTED");
  const body = contactInput(name, phone);
  if (!body.success) return fail("CONTACT_REQUIRED");
  return parsed(await accountFetch("/api/v1/me", MeResponse, { method: "PATCH", body: body.data, signal }));
}
