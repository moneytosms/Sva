import "@/lib/zodConfig";
import {
  DONOR_NOTICE_VERSION,
  DonationLogEntry,
  GetDonorResponse,
  LogDonationRequest,
  PutDonorRequest,
  ServerLocale,
} from "@sva/contracts";
import { z } from "zod";
import { type AccountErrorCode, type AccountResult, accountFetch } from "./client";

export type Donor = z.infer<typeof GetDonorResponse>;
export type DonationEntry = z.infer<typeof DonationLogEntry>;
export type DonorDraft = Omit<z.input<typeof PutDonorRequest>, "consent">;
export type DonorResult<T> = { ok: true; value: T } | { ok: false; code: AccountErrorCode; retryable: boolean };

// Nothing is cached here: every call goes to the server and the caller keeps the result in state.
const toResult = <T>(r: AccountResult<T>): DonorResult<T> =>
  r.ok ? { ok: true, value: r.data } : { ok: false, code: r.code, retryable: r.retryable };
const refused = (code: AccountErrorCode): Promise<DonorResult<never>> => Promise.resolve({ ok: false, code, retryable: false });

export const getDonor = (signal?: AbortSignal) => accountFetch("/api/v1/donor", GetDonorResponse, { signal }).then(toResult);

// The consent object is built here from the contract constants, never typed in a screen. With
// consent false nothing is sent.
export function saveDonor(draft: DonorDraft, consent: boolean, locale: z.infer<typeof ServerLocale>, signal?: AbortSignal) {
  if (!consent) return refused("CONSENT_REQUIRED");
  const body = PutDonorRequest.safeParse({
    ...draft,
    consent: { granted: true, purpose: "donor_listing", noticeVersion: DONOR_NOTICE_VERSION, noticeLocale: locale },
  });
  if (!body.success) return refused("INVALID_INPUT");
  return accountFetch("/api/v1/donor", GetDonorResponse, { method: "PUT", body: body.data, signal }).then(toResult);
}

// 204: the server erased the profile, the log and pending matches.
export const withdrawDonor = (signal?: AbortSignal) =>
  accountFetch("/api/v1/donor", z.undefined(), { method: "DELETE", signal }).then(toResult);

export function logDonation(date: string, signal?: AbortSignal) {
  const body = LogDonationRequest.safeParse({ date });
  if (!body.success) return refused("INVALID_INPUT");
  return accountFetch("/api/v1/donor/donations", DonationLogEntry, { method: "POST", body: body.data, signal }).then(toResult);
}

export const removeDonation = (id: string, signal?: AbortSignal) =>
  accountFetch(`/api/v1/donor/donations/${encodeURIComponent(id)}`, z.undefined(), { method: "DELETE", signal }).then(toResult);
