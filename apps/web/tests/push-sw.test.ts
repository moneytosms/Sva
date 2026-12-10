import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://sva.test";
const HOME = `${ORIGIN}/`;
const WORKER = readFileSync(
  new URL("../public/sw.js", import.meta.url),
  "utf8",
);
const FALLBACK_BODY = "Sva: you have an update.";

interface WorkerEvent {
  data?: { json: () => unknown };
  notification?: { close: () => void; data?: { url?: string } };
  respondWith?: (result: Promise<Response>) => void;
  waitUntil: (settled: Promise<unknown>) => void;
}

function workerHarness(windows: unknown[] = []) {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const showNotification = vi.fn(async () => undefined);
  const openWindow = vi.fn(async () => null);
  const matchAll = vi.fn(async () => windows);
  const scope = {
    location: new URL(HOME),
    registration: { scope: HOME, showNotification },
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined), matchAll, openWindow },
    addEventListener: (type: string, handler: (event: WorkerEvent) => void) =>
      handlers.set(type, handler),
  };
  runInNewContext(WORKER, {
    self: scope,
    URL,
    Request,
    Response,
    TextEncoder,
    crypto,
    caches: {
      keys: async () => [],
      delete: async () => false,
      open: async () => ({}),
    },
    fetch: vi.fn(),
  });

  async function dispatch(
    type: string,
    event: Omit<WorkerEvent, "waitUntil">,
  ): Promise<void> {
    const handler = handlers.get(type);
    if (!handler) throw new Error(`Missing worker listener for ${type}`);
    const jobs: Promise<unknown>[] = [];
    handler({
      ...event,
      waitUntil: (job) => {
        jobs.push(job);
      },
    });
    await Promise.all(jobs);
  }

  return { dispatch, showNotification, openWindow, matchAll };
}

function pushWith(json: () => unknown) {
  return { data: { json } };
}

describe("push notifications in sw.js", () => {
  it("shows the server payload with the generic tag and sanitised url", async () => {
    const { dispatch, showNotification } = workerHarness();
    await dispatch(
      "push",
      pushWith(() => ({ v: 1, title: "Sva", body: FALLBACK_BODY, url: "/" })),
    );
    expect(showNotification).toHaveBeenCalledWith("Sva", {
      body: FALLBACK_BODY,
      tag: "sva-update",
      data: { url: "/" },
    });
  });

  it("falls back to the generic notification when the payload is not JSON", async () => {
    const { dispatch, showNotification } = workerHarness();
    await dispatch(
      "push",
      pushWith(() => {
        throw new SyntaxError("bad json");
      }),
    );
    expect(showNotification).toHaveBeenCalledWith("Sva", {
      body: FALLBACK_BODY,
      tag: "sva-update",
      data: { url: "/" },
    });
  });

  it("falls back to the generic notification when there is no payload", async () => {
    const { dispatch, showNotification } = workerHarness();
    await dispatch("push", {});
    expect(showNotification).toHaveBeenCalledWith("Sva", {
      body: FALLBACK_BODY,
      tag: "sva-update",
      data: { url: "/" },
    });
  });

  it.each([
    "https://evil.test/x",
    "//evil.test",
    "/\\evil.test",
    "javascript:alert(1)",
    "relative",
    42,
  ])("rejects off-origin or malformed url %j", async (url) => {
    const { dispatch, showNotification } = workerHarness();
    await dispatch(
      "push",
      pushWith(() => ({ v: 1, title: "Sva", body: FALLBACK_BODY, url })),
    );
    expect(showNotification).toHaveBeenCalledWith("Sva", {
      body: FALLBACK_BODY,
      tag: "sva-update",
      data: { url: "/" },
    });
  });

  it("shows the fallback when the payload is JSON null", async () => {
    const { dispatch, showNotification } = workerHarness();
    await dispatch("push", pushWith(() => null));
    expect(showNotification).toHaveBeenCalledWith("Sva", { body: FALLBACK_BODY, tag: "sva-update", data: { url: "/" } });
  });

  it("keeps a same-origin path", async () => {
    const { dispatch, showNotification } = workerHarness();
    await dispatch(
      "push",
      pushWith(() => ({
        v: 1,
        title: "Sva",
        body: FALLBACK_BODY,
        url: "/today",
      })),
    );
    expect(showNotification).toHaveBeenCalledWith(
      "Sva",
      expect.objectContaining({ data: { url: "/today" } }),
    );
  });

  it("closes the notification and focuses an open window, navigating it to the url", async () => {
    const focus = vi.fn(async () => undefined);
    const navigate = vi.fn(async () => undefined);
    const { dispatch, openWindow } = workerHarness([{ focus, navigate }]);
    const close = vi.fn();
    await dispatch("notificationclick", {
      notification: { close, data: { url: "/today" } },
    });
    expect(close).toHaveBeenCalled();
    expect(focus).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("/today");
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("focuses an open window without navigate support", async () => {
    const focus = vi.fn(async () => undefined);
    const { dispatch, openWindow } = workerHarness([{ focus }]);
    await dispatch("notificationclick", {
      notification: { close: vi.fn(), data: { url: "/" } },
    });
    expect(focus).toHaveBeenCalled();
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("opens a window when none is open", async () => {
    const { dispatch, openWindow } = workerHarness([]);
    await dispatch("notificationclick", {
      notification: { close: vi.fn(), data: { url: "/today" } },
    });
    expect(openWindow).toHaveBeenCalledWith("/today");
  });

  it("opens the home page when the clicked url is off-origin", async () => {
    const { dispatch, openWindow } = workerHarness([]);
    await dispatch("notificationclick", {
      notification: { close: vi.fn(), data: { url: "https://evil.test/x" } },
    });
    expect(openWindow).toHaveBeenCalledWith("/");
  });
});
