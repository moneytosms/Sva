import {
  PushPublicKeyResponse,
  PushSubscriptionResponse,
} from "@sva/contracts";
import { z } from "zod";
import {
  accountFetch,
  type AccountErrorCode,
  type AccountResult,
} from "@/lib/account/client";
import { isNative } from "./runtime";

// Web Push for the installed or production web app. The server sends only a generic
// "Sva: you have an update." notification; nothing about health is ever in a push.

export type PushSupport =
  "supported" | "unsupported" | "needs_install" | "denied" | "native";

export type EnableResult =
  | { status: "on" }
  | { status: "denied" }
  | { status: "not_configured" }
  | {
      status: "failed";
      code: AccountErrorCode | "UNSUPPORTED" | "SUBSCRIBE_FAILED";
    };

export type DisableResult =
  | { status: "off" }
  | { status: "failed"; code: AccountErrorCode | "UNSUPPORTED" };

type Subscription = z.infer<typeof PushSubscriptionResponse>;

// The server subscription id lives only in memory: storage is off-limits for this app.
// After a reload it is unknown, and disablePush learns it again by re-posting the subscription.
let subscriptionId: string | null = null;

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent but still has touch points.
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    nav.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

function platformName(): Subscription["platform"] {
  if (isIos()) return "ios";
  if (/Android/.test(navigator.userAgent)) return "android";
  return "desktop";
}

export function pushSupport(): PushSupport {
  // The Capacitor app has its own alarms and Telegram alerts, so it never touches the web worker.
  if (isNative()) return "native";
  if (typeof navigator === "undefined" || typeof window === "undefined")
    return "unsupported";
  // iPhone and iPad only offer web push to installed apps, so say so before any capability check.
  if (isIos() && !isStandalone()) return "needs_install";
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  return "supported";
}

// Null in development, because OfflineShellStatus registers the worker only in production.
export async function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (isNative()) return null;
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator))
    return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

// False only when the server has no VAPID keys (NOT_FOUND). A network failure counts as configured, so the switch stays usable.
export async function pushConfigured(signal?: AbortSignal): Promise<boolean> {
  const key = await accountFetch(
    "/api/v1/push/public-key",
    PushPublicKeyResponse,
    { auth: false, signal },
  );
  return key.ok || key.code !== "NOT_FOUND";
}

export async function currentPushState(): Promise<{
  on: boolean;
  subscriptionId: string | null;
}> {
  const registration = await getRegistration();
  const subscription = registration
    ? await registration.pushManager.getSubscription()
    : null;
  return { on: subscription !== null, subscriptionId };
}

// Posts the browser subscription and returns the server record (the POST is an idempotent upsert).
async function registerSubscription(
  subscription: PushSubscription,
  signal?: AbortSignal,
): Promise<AccountResult<Subscription>> {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!json.endpoint || !p256dh || !auth) {
    return { ok: false, code: "BAD_RESPONSE", status: 0, retryable: false };
  }
  return accountFetch("/api/v1/push/subscriptions", PushSubscriptionResponse, {
    method: "POST",
    body: {
      endpoint: json.endpoint,
      keys: { p256dh, auth },
      platform: platformName(),
    },
    signal,
  });
}

// Must only be called from a click handler: browsers refuse the permission prompt otherwise.
export async function enablePush(signal?: AbortSignal): Promise<EnableResult> {
  if (isNative()) return { status: "failed", code: "UNSUPPORTED" };
  const support = pushSupport();
  if (support === "unsupported" || support === "needs_install") {
    return { status: "failed", code: "UNSUPPORTED" };
  }
  if (support === "denied") return { status: "denied" };

  const key = await accountFetch(
    "/api/v1/push/public-key",
    PushPublicKeyResponse,
    {
      auth: false,
      signal,
    },
  );
  if (!key.ok) {
    return key.code === "NOT_FOUND"
      ? { status: "not_configured" }
      : { status: "failed", code: key.code };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };

  const registration = await getRegistration();
  if (!registration) return { status: "failed", code: "UNSUPPORTED" };

  let subscription: PushSubscription;
  try {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key.data.publicKey),
    });
  } catch {
    return { status: "failed", code: "SUBSCRIBE_FAILED" };
  }

  const saved = await registerSubscription(subscription, signal);
  if (!saved.ok) {
    await subscription.unsubscribe();
    return { status: "failed", code: saved.code };
  }
  subscriptionId = saved.data.id;
  return { status: "on" };
}

export async function disablePush(
  signal?: AbortSignal,
): Promise<DisableResult> {
  if (isNative()) return { status: "failed", code: "UNSUPPORTED" };
  const registration = await getRegistration();
  const subscription = registration
    ? await registration.pushManager.getSubscription()
    : null;

  let id = subscriptionId;
  if (!id && subscription) {
    const again = await registerSubscription(subscription, signal);
    if (!again.ok) return { status: "failed", code: again.code };
    id = again.data.id;
  }

  if (id) {
    // A 204 has no body, so the schema accepts undefined. NOT_FOUND means the server already forgot it.
    const removed = await accountFetch(
      `/api/v1/push/subscriptions/${encodeURIComponent(id)}`,
      z.undefined(),
      { method: "DELETE", signal },
    );
    if (!removed.ok && removed.code !== "NOT_FOUND")
      return { status: "failed", code: removed.code };
  }

  if (subscription) await subscription.unsubscribe();
  subscriptionId = null;
  return { status: "off" };
}
