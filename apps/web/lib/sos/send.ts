// SOS transport and offline queue (#158). The real network call is #160; until it registers a
// transport, the default says "not signed in" so nothing is ever sent from here by accident.

export type SosAlertRequest = {
  clientEventId: string;
  subjectId: string;
  triggeredAt: string;
  location: { lat: number; lng: number; accuracyM: number } | null;
};

export type SosSendResult =
  | { status: "sent"; sosId: string; recipients: number }
  | { status: "no_recipients" }
  | { status: "not_signed_in" }
  | { status: "failed"; retryable: boolean };

export interface SosTransport {
  send(req: SosAlertRequest, signal: AbortSignal): Promise<SosSendResult>;
  cancel(sosId: string, signal: AbortSignal): Promise<{ status: "cancelled" | "too_late" | "failed" }>;
}

const notSignedIn: SosTransport = {
  send: async () => ({ status: "not_signed_in" }),
  cancel: async () => ({ status: "failed" }),
};

let transport: SosTransport = notSignedIn;

export function setSosTransport(t: SosTransport): void {
  transport = t;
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
  if (offline()) {
    queue.set(req.clientEventId, { req, queuedAt: now });
    return { status: "queued" };
  }
  try {
    return await transport.send(req, signal);
  } catch {
    return { status: "failed", retryable: true };
  }
}
