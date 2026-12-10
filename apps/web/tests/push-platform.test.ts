import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const accountFetch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/account/client", () => ({ accountFetch }));

const isNative = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/lib/platform/runtime", () => ({ isNative }));

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const DESKTOP_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const PUBLIC_KEY =
  "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
const SUBSCRIPTION_JSON = {
  endpoint: "https://push.example.test/send/abc",
  keys: { p256dh: "p256dh-value", auth: "auth-value" },
};
const SAVED = {
  id: "sub-1",
  platform: "desktop",
  createdAt: "2026-12-11T00:00:00.000Z",
};

type Sub = {
  toJSON: () => typeof SUBSCRIPTION_JSON;
  unsubscribe: ReturnType<typeof vi.fn>;
};

function makeSub(): Sub {
  return {
    toJSON: () => SUBSCRIPTION_JSON,
    unsubscribe: vi.fn(async () => true),
  };
}

function browser(options: {
  ua?: string;
  standalone?: boolean;
  permission?: NotificationPermission;
  requestPermission?: () => Promise<NotificationPermission>;
  serviceWorker?: boolean;
  existing?: Sub | null;
  subscribe?: () => Promise<Sub>;
}) {
  const sub = makeSub();
  // By default the browser already holds the subscription that subscribe() returns.
  const existing = options.existing === undefined ? sub : options.existing;
  const pushManager = {
    getSubscription: vi.fn(async () => existing),
    subscribe: vi.fn(options.subscribe ?? (async () => sub)),
  };
  const registration = { pushManager };
  const withSw = options.serviceWorker ?? true;
  const navigatorStub = {
    userAgent: options.ua ?? DESKTOP_UA,
    maxTouchPoints: 0,
    standalone: options.standalone,
    ...(withSw
      ? { serviceWorker: { getRegistration: vi.fn(async () => registration) } }
      : {}),
  };
  const NotificationStub = Object.assign(vi.fn(), {
    permission: options.permission ?? "default",
    requestPermission: vi.fn(
      options.requestPermission ?? (async () => "granted"),
    ),
  });
  const windowStub = {
    PushManager: class {},
    Notification: NotificationStub,
    matchMedia: () => ({ matches: false }),
  };
  vi.stubGlobal("navigator", navigatorStub);
  vi.stubGlobal("window", windowStub);
  vi.stubGlobal("Notification", NotificationStub);
  return { pushManager, sub, NotificationStub };
}

function ok<T>(data: T) {
  return { ok: true, data, res: new Response() };
}

function fail(code: string, status = 500) {
  return { ok: false, code, status, retryable: false };
}

// Route the account calls by path and method so the order of calls can be asserted.
function routeAccount(routes: Record<string, (method: string) => unknown>) {
  accountFetch.mockImplementation(
    async (path: string, _schema: unknown, init: { method?: string } = {}) => {
      const key = `${init.method ?? "GET"} ${path.split("?")[0]}`;
      const match = Object.keys(routes).find(
        (k) => key === k || key.startsWith(`${k}/`),
      );
      if (!match) throw new Error(`unexpected account call ${key}`);
      return routes[match]!(init.method ?? "GET");
    },
  );
}

beforeEach(() => {
  vi.resetModules();
  accountFetch.mockReset();
  isNative.mockReturnValue(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("urlBase64ToUint8Array", () => {
  it("decodes a known vector", async () => {
    const { urlBase64ToUint8Array } = await import("@/lib/platform/push");
    expect([...urlBase64ToUint8Array("AQID")]).toEqual([1, 2, 3]);
  });

  it("decodes url-safe characters like the standard alphabet", async () => {
    const { urlBase64ToUint8Array } = await import("@/lib/platform/push");
    expect([...urlBase64ToUint8Array("-_8")]).toEqual([
      ...urlBase64ToUint8Array("+/8"),
    ]);
  });
});

describe("pushSupport", () => {
  it("is unsupported without a service worker", async () => {
    browser({ serviceWorker: false });
    const { pushSupport } = await import("@/lib/platform/push");
    expect(pushSupport()).toBe("unsupported");
  });

  it("asks iPhone users in a normal tab to install first", async () => {
    browser({ ua: IPHONE_UA, standalone: false });
    const { pushSupport } = await import("@/lib/platform/push");
    expect(pushSupport()).toBe("needs_install");
  });

  it("allows iPhone users who opened the installed app", async () => {
    browser({ ua: IPHONE_UA, standalone: true });
    const { pushSupport } = await import("@/lib/platform/push");
    expect(pushSupport()).toBe("supported");
  });

  it("is supported on desktop with service worker, push and notifications", async () => {
    browser({ ua: DESKTOP_UA });
    const { pushSupport } = await import("@/lib/platform/push");
    expect(pushSupport()).toBe("supported");
  });

  it("reports denied when the permission was refused", async () => {
    browser({ ua: DESKTOP_UA, permission: "denied" });
    const { pushSupport } = await import("@/lib/platform/push");
    expect(pushSupport()).toBe("denied");
  });
});

describe("enablePush", () => {
  it("reports not_configured when the server has no public key", async () => {
    const { NotificationStub, pushManager } = browser({});
    routeAccount({
      "GET /api/v1/push/public-key": () => fail("NOT_FOUND", 404),
    });
    const { enablePush } = await import("@/lib/platform/push");
    expect(await enablePush()).toEqual({ status: "not_configured" });
    expect(NotificationStub.requestPermission).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(accountFetch.mock.calls[0]?.[2]).toMatchObject({ auth: false });
  });

  it("reports denied and does not subscribe when permission is refused", async () => {
    const { pushManager } = browser({
      requestPermission: async () => "denied",
    });
    routeAccount({
      "GET /api/v1/push/public-key": () => ok({ publicKey: PUBLIC_KEY }),
    });
    const { enablePush } = await import("@/lib/platform/push");
    expect(await enablePush()).toEqual({ status: "denied" });
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it("unsubscribes locally when saving the subscription fails", async () => {
    const { sub } = browser({});
    routeAccount({
      "GET /api/v1/push/public-key": () => ok({ publicKey: PUBLIC_KEY }),
      "POST /api/v1/push/subscriptions": () => fail("INTERNAL_ERROR"),
    });
    const { enablePush } = await import("@/lib/platform/push");
    expect(await enablePush()).toEqual({
      status: "failed",
      code: "INTERNAL_ERROR",
    });
    expect(sub.unsubscribe).toHaveBeenCalled();
  });

  it("turns push on when the server accepts the subscription", async () => {
    const { sub, pushManager } = browser({});
    routeAccount({
      "GET /api/v1/push/public-key": () => ok({ publicKey: PUBLIC_KEY }),
      "POST /api/v1/push/subscriptions": () => ok(SAVED),
    });
    const { enablePush } = await import("@/lib/platform/push");
    expect(await enablePush()).toEqual({ status: "on" });
    expect(pushManager.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({ userVisibleOnly: true }),
    );
    expect(sub.unsubscribe).not.toHaveBeenCalled();
    const post = accountFetch.mock.calls.find((c) => c[2]?.method === "POST");
    expect(post?.[2].body).toEqual({
      endpoint: SUBSCRIPTION_JSON.endpoint,
      keys: { p256dh: "p256dh-value", auth: "auth-value" },
      platform: "desktop",
    });
  });
});

describe("pushConfigured", () => {
  it("is false only when the server has no public key", async () => {
    browser({});
    routeAccount({
      "GET /api/v1/push/public-key": () => fail("NOT_FOUND", 404),
    });
    const { pushConfigured } = await import("@/lib/platform/push");
    expect(await pushConfigured()).toBe(false);
  });

  it("stays true on a network failure", async () => {
    browser({});
    routeAccount({ "GET /api/v1/push/public-key": () => fail("NETWORK", 0) });
    const { pushConfigured } = await import("@/lib/platform/push");
    expect(await pushConfigured()).toBe(true);
  });
});

describe("disablePush", () => {
  it("deletes the server subscription then unsubscribes locally", async () => {
    const { sub } = browser({});
    routeAccount({
      "GET /api/v1/push/public-key": () => ok({ publicKey: PUBLIC_KEY }),
      "POST /api/v1/push/subscriptions": () => ok(SAVED),
      "DELETE /api/v1/push/subscriptions": () => ok(undefined),
    });
    const { enablePush, disablePush } = await import("@/lib/platform/push");
    await enablePush();
    expect(await disablePush()).toEqual({ status: "off" });
    const del = accountFetch.mock.calls.find((c) => c[2]?.method === "DELETE");
    expect(del?.[0]).toBe("/api/v1/push/subscriptions/sub-1");
    expect(sub.unsubscribe).toHaveBeenCalled();
  });

  it("after a reload re-posts the current subscription, then deletes it", async () => {
    const existing = makeSub();
    browser({ existing });
    routeAccount({
      "POST /api/v1/push/subscriptions": () => ok(SAVED),
      "DELETE /api/v1/push/subscriptions": () => ok(undefined),
    });
    const { disablePush } = await import("@/lib/platform/push");
    expect(await disablePush()).toEqual({ status: "off" });
    const methods = accountFetch.mock.calls.map((c) => c[2]?.method);
    expect(methods).toEqual(["POST", "DELETE"]);
    expect(accountFetch.mock.calls[1]?.[0]).toBe(
      "/api/v1/push/subscriptions/sub-1",
    );
    expect(existing.unsubscribe).toHaveBeenCalled();
  });

  it("reports failed and keeps the local subscription when the delete fails", async () => {
    const existing = makeSub();
    browser({ existing });
    routeAccount({
      "POST /api/v1/push/subscriptions": () => ok(SAVED),
      "DELETE /api/v1/push/subscriptions": () => fail("INTERNAL_ERROR"),
    });
    const { disablePush } = await import("@/lib/platform/push");
    expect(await disablePush()).toEqual({
      status: "failed",
      code: "INTERNAL_ERROR",
    });
    expect(existing.unsubscribe).not.toHaveBeenCalled();
  });
});

describe("inside the Capacitor app", () => {
  // Any read of navigator.serviceWorker fails the test: the native shell must never touch it.
  function nativeShell() {
    const serviceWorkerRead = vi.fn();
    const requestPermission = vi.fn(async () => "granted" as const);
    vi.stubGlobal("navigator", {
      userAgent: DESKTOP_UA,
      maxTouchPoints: 0,
      get serviceWorker() {
        serviceWorkerRead();
        return undefined;
      },
    });
    vi.stubGlobal("window", {
      PushManager: class {},
      Notification: Object.assign(vi.fn(), {
        permission: "default",
        requestPermission,
      }),
      matchMedia: () => ({ matches: false }),
    });
    isNative.mockReturnValue(true);
    return { serviceWorkerRead, requestPermission };
  }

  it("reports native support without touching the service worker", async () => {
    const { serviceWorkerRead } = nativeShell();
    const { pushSupport } = await import("@/lib/platform/push");
    expect(pushSupport()).toBe("native");
    expect(serviceWorkerRead).not.toHaveBeenCalled();
  });

  it("resolves no registration without touching the service worker", async () => {
    const { serviceWorkerRead } = nativeShell();
    const { getRegistration } = await import("@/lib/platform/push");
    expect(await getRegistration()).toBeNull();
    expect(serviceWorkerRead).not.toHaveBeenCalled();
  });

  it("fails enablePush without asking for permission or touching the service worker", async () => {
    const { serviceWorkerRead, requestPermission } = nativeShell();
    const { enablePush } = await import("@/lib/platform/push");
    expect(await enablePush()).toEqual({
      status: "failed",
      code: "UNSUPPORTED",
    });
    expect(requestPermission).not.toHaveBeenCalled();
    expect(accountFetch).not.toHaveBeenCalled();
    expect(serviceWorkerRead).not.toHaveBeenCalled();
  });

  it("fails disablePush without touching the service worker", async () => {
    const { serviceWorkerRead } = nativeShell();
    const { disablePush } = await import("@/lib/platform/push");
    expect(await disablePush()).toEqual({
      status: "failed",
      code: "UNSUPPORTED",
    });
    expect(accountFetch).not.toHaveBeenCalled();
    expect(serviceWorkerRead).not.toHaveBeenCalled();
  });
});
