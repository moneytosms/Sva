// SOS transport and offline queue (#158, #160). The default transport posts to the server through
// accountFetch, so a signed-out user gets "not signed in" without any request. setSosTransport stays for tests.

import { accountFetch } from "@/lib/account/client";
import { apiUrl } from "@/lib/platform/api";
import { DeviceOnlyError } from "@/lib/processing/mode";
import { SosCancelResponse, SosResponse } from "@sva/contracts";
import type { LocaleCode } from "@/lib/i18n/types";

export type SosAlertRequest = {
  clientEventId: string;
  subjectId: string;
  triggeredAt: string;
  location: { lat: number; lng: number; accuracyM: number } | null;
  locale: LocaleCode;
};

export type SosSendResult =
  | { status: "sent"; sosId: string; recipients: number }
  | { status: "no_recipients" }
  | { status: "not_signed_in" }
  | { status: "device_only" }
  | { status: "failed"; retryable: boolean };

export type SosCancelResult = { status: "cancelled" | "too_late" | "failed" };

export interface SosTransport {
  send(req: SosAlertRequest, signal: AbortSignal): Promise<SosSendResult>;
  cancel(sosId: string, signal: AbortSignal): Promise<SosCancelResult>;
}

// accountFetch reads the token first, so a null token never reaches the network.
// 404 means the subject was never registered, i.e. nobody is in the circle: no auto-registration.
export function createServerSosTransport(): SosTransport {
  return {
    async send(req, signal) {
      const path = `/api/v1/subjects/${encodeURIComponent(req.subjectId)}/sos` as const;
      try {
        apiUrl(path);
      } catch (e) {
        if (e instanceof DeviceOnlyError) return { status: "device_only" };
        throw e;
      }
      const location = req.location ? { lat: req.location.lat, lng: req.location.lng } : null;
      const res = await accountFetch(path, SosResponse, {
        method: "POST",
        body: {
          clientEventId: req.clientEventId,
          triggeredAt: req.triggeredAt,
          location,
          locale: req.locale,
        },
        signal,
      });
      if (res.ok) {
        if (res.data.recipientCount === 0) return { status: "no_recipients" };
        return {
          status: "sent",
          sosId: res.data.sosId,
          recipients: res.data.recipientCount,
        };
      }
      if (res.code === "UNAUTHENTICATED") return { status: "not_signed_in" };
      if (res.code === "NOT_FOUND") return { status: "no_recipients" };
      return { status: "failed", retryable: res.retryable };
    },
    async cancel(sosId, signal) {
      const res = await accountFetch(`/api/v1/sos/${encodeURIComponent(sosId)}/cancel`, SosCancelResponse, { method: "POST", signal });
      if (!res.ok) return { status: "failed" };
      return { status: res.data.cancelled ? "cancelled" : "too_late" };
    },
  };
}

let transport: SosTransport = createServerSosTransport();

export function setSosTransport(t: SosTransport): void {
  transport = t;
}

// Cancels a server event that already exists (the machine only reaches this once a sosId is known).
export async function cancelSos(sosId: string, signal: AbortSignal): Promise<SosCancelResult> {
  try {
    return await transport.cancel(sosId, signal);
  } catch {
    return { status: "failed" };
  }
}

// In memory on purpose: coordinates and the subject id are not written to any storage, so a closed tab loses the alert
// (the UI says "when Sva is open"). Expiry is decided by the state machine, which owns the clock.
const queue = new Map<string, { req: SosAlertRequest; queuedAt: number }>();

export const queuedIds = (): string[] => [...queue.keys()];
export const dropQueued = (clientEventId: string): void => void queue.delete(clientEventId);

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

// A retry of the same clientEventId replaces its queue entry, so the server sees one idempotent event.
export async function sendSos(req: SosAlertRequest, signal: AbortSignal, now = Date.now()): Promise<SosSendResult | { status: "queued" }> {
  queue.delete(req.clientEventId);
  if (signal.aborted) return { status: "failed", retryable: false };
  // Check processing mode before offline queueing so device-only alerts are never queued or retried.
  try {
    apiUrl(`/api/v1/subjects/${encodeURIComponent(req.subjectId)}/sos`);
  } catch (e) {
    if (e instanceof DeviceOnlyError) return { status: "device_only" };
    throw e;
  }
  if (offline()) {
    queue.set(req.clientEventId, { req, queuedAt: now });
    return { status: "queued" };
  }
  try {
    return await transport.send(req, signal);
  } catch (e) {
    if (e instanceof DeviceOnlyError) return { status: "device_only" };
    return { status: "failed", retryable: true };
  }
}
