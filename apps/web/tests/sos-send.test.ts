import { afterEach, describe, expect, it, vi } from "vitest";
import { blockedAttempts, DeviceOnlyError, resetBlockedAttempts, setCurrentMode } from "@/lib/processing/mode";
import { cancelSos, createServerSosTransport, dropQueued, queuedIds, sendSos, setSosTransport, type SosAlertRequest, type SosTransport } from "@/lib/sos/send";

const token = vi.hoisted(() => ({ value: "tok-test" as string | null }));
vi.mock("@/lib/account/token", () => ({
  getToken: async () => token.value,
  clearToken: async () => {},
}));

const SUBJECT = "p1";
const SOS_ID = "22222222-2222-4222-8222-222222222222";
const req: SosAlertRequest = {
  clientEventId: "11111111-1111-4111-8111-111111111111",
  subjectId: SUBJECT,
  triggeredAt: "2026-12-11T00:00:00.000Z",
  location: null,
  locale: "en-IN",
};
const live = () => new AbortController().signal;

const fake = (send: SosTransport["send"]): SosTransport => ({
  send: vi.fn(send),
  cancel: vi.fn(async () => ({ status: "cancelled" as const })),
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const okBody = {
  sosId: SOS_ID,
  status: "pending",
  sendAfter: "2026-12-11T00:00:05.000Z",
  recipientCount: 2,
};
const fetchMock = (res: Response | (() => Response)) => {
  const f = vi.fn(async () => (typeof res === "function" ? res() : res.clone()));
  vi.stubGlobal("fetch", f);
  return f;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  token.value = "tok-test";
  setCurrentMode("connected");
  resetBlockedAttempts();
  setSosTransport(createServerSosTransport());
  for (const id of queuedIds()) dropQueued(id);
});

describe("sendSos", () => {
  it("the default transport reports not signed in without any request when there is no token", async () => {
    token.value = null;
    const f = fetchMock(json(200, okBody));
    expect(await sendSos(req, live())).toEqual({ status: "not_signed_in" });
    expect(f).not.toHaveBeenCalled();
  });
  it("passes the request and signal to the transport once", async () => {
    const t = fake(async () => ({
      status: "sent",
      sosId: "s1",
      recipients: 2,
    }));
    setSosTransport(t);
    const signal = live();
    expect(await sendSos(req, signal)).toEqual({
      status: "sent",
      sosId: "s1",
      recipients: 2,
    });
    expect(t.send).toHaveBeenCalledTimes(1);
    expect(t.send).toHaveBeenCalledWith(req, signal);
  });
  it("a throwing transport is a retryable failure, not an exception", async () => {
    setSosTransport(fake(async () => Promise.reject(new Error("net"))));
    expect(await sendSos(req, live())).toEqual({
      status: "failed",
      retryable: true,
    });
  });
  it("an aborted session never reaches the transport", async () => {
    const t = fake(async () => ({ status: "sent", sosId: "s", recipients: 1 }));
    setSosTransport(t);
    const c = new AbortController();
    c.abort();
    expect(await sendSos(req, c.signal)).toEqual({
      status: "failed",
      retryable: false,
    });
    expect(t.send).not.toHaveBeenCalled();
  });
  it("a result that arrives after the session aborted is still returned to the caller, which must drop it", async () => {
    const c = new AbortController();
    setSosTransport(
      fake(async () => {
        c.abort();
        return { status: "sent", sosId: "late", recipients: 1 };
      }),
    );
    const result = await sendSos(req, c.signal);
    expect(c.signal.aborted).toBe(true);
    expect(result).toMatchObject({ status: "sent", sosId: "late" });
  });
  it("in device-only mode returns device_only without calling fetch or queueing", async () => {
    setCurrentMode("device_only");
    const f = fetchMock(json(200, okBody));
    expect(await sendSos(req, live())).toEqual({ status: "device_only" });
    expect(f).not.toHaveBeenCalled();
    expect(queuedIds()).toEqual([]);
    expect(blockedAttempts()).toBe(1);
  });
  it("maps a transport throwing DeviceOnlyError to device_only", async () => {
    setSosTransport(
      fake(async () => {
        throw new DeviceOnlyError(`/api/v1/subjects/${SUBJECT}/sos`);
      }),
    );
    expect(await sendSos(req, live())).toEqual({ status: "device_only" });
    expect(queuedIds()).toEqual([]);
  });
});

describe("createServerSosTransport", () => {
  it("posts exactly once per clientEventId with a Bearer token to the subject SOS path", async () => {
    const f = fetchMock(json(200, okBody));
    expect(await sendSos(req, live())).toEqual({
      status: "sent",
      sosId: SOS_ID,
      recipients: 2,
    });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith(`/api/v1/subjects/${SUBJECT}/sos`)).toBe(true);
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-test");
    expect(JSON.parse(init.body as string)).toEqual({
      clientEventId: req.clientEventId,
      triggeredAt: req.triggeredAt,
      location: null,
      locale: "en-IN",
    });
  });
  it("sends the location only when one was given, and only lat and lng", async () => {
    const f = fetchMock(json(200, okBody));
    await createServerSosTransport().send({ ...req, location: { lat: 10.5, lng: 76.2, accuracyM: 40 } }, live());
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string).location).toEqual({
      lat: 10.5,
      lng: 76.2,
    });
  });
  it("zero recipients is no_recipients", async () => {
    fetchMock(json(200, { ...okBody, recipientCount: 0 }));
    expect(await createServerSosTransport().send(req, live())).toEqual({
      status: "no_recipients",
    });
  });
  it("429 is a retryable failure", async () => {
    fetchMock(
      json(429, {
        error: { code: "RATE_LIMITED", message: "slow", retryable: true },
      }),
    );
    expect(await createServerSosTransport().send(req, live())).toEqual({
      status: "failed",
      retryable: true,
    });
  });
  it("403 is a non-retryable failure", async () => {
    fetchMock(
      json(403, {
        error: { code: "FORBIDDEN", message: "no", retryable: false },
      }),
    );
    expect(await createServerSosTransport().send(req, live())).toEqual({
      status: "failed",
      retryable: false,
    });
  });
  it("404 means nobody is in the circle and is not retried", async () => {
    const f = fetchMock(
      json(404, {
        error: { code: "NOT_FOUND", message: "none", retryable: false },
      }),
    );
    expect(await createServerSosTransport().send(req, live())).toEqual({
      status: "no_recipients",
    });
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("an invalid 2xx body is a non-retryable failure", async () => {
    fetchMock(json(200, { nope: true }));
    expect(await createServerSosTransport().send(req, live())).toEqual({
      status: "failed",
      retryable: false,
    });
  });
  it("a network error is a retryable failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Promise.reject(new TypeError("offline"))),
    );
    expect(await createServerSosTransport().send(req, live())).toEqual({
      status: "failed",
      retryable: true,
    });
  });
  it("writes nothing to the console", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    fetchMock(
      json(429, {
        error: { code: "RATE_LIMITED", message: "slow", retryable: true },
      }),
    );
    await sendSos({ ...req, location: { lat: 10.5, lng: 76.2, accuracyM: 40 } }, live());
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});

describe("cancelSos", () => {
  it("POSTs to the cancel path and reports cancelled", async () => {
    const f = fetchMock(json(200, { sosId: SOS_ID, status: "cancelled", cancelled: true }));
    expect(await cancelSos(SOS_ID, live())).toEqual({ status: "cancelled" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.endsWith(`/api/v1/sos/${SOS_ID}/cancel`)).toBe(true);
    expect(init.method).toBe("POST");
  });
  it("a sent event reports too_late", async () => {
    fetchMock(json(200, { sosId: SOS_ID, status: "sent", cancelled: false }));
    expect(await cancelSos(SOS_ID, live())).toEqual({ status: "too_late" });
  });
});

describe("offline queue", () => {
  it("offline queues without calling the transport, online retry sends once and clears the entry", async () => {
    const t = fake(async () => ({
      status: "sent",
      sosId: "s1",
      recipients: 1,
    }));
    setSosTransport(t);
    vi.stubGlobal("navigator", { onLine: false });
    expect(await sendSos(req, live())).toEqual({ status: "queued" });
    expect(queuedIds()).toEqual([req.clientEventId]);
    expect(t.send).not.toHaveBeenCalled();
    vi.stubGlobal("navigator", { onLine: true });
    expect(await sendSos(req, live())).toMatchObject({ status: "sent" });
    expect(t.send).toHaveBeenCalledTimes(1);
    expect(queuedIds()).toEqual([]);
  });
  it("dropQueued removes the entry", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await sendSos(req, live());
    dropQueued(req.clientEventId);
    expect(queuedIds()).toEqual([]);
  });
  it("never writes to web storage", async () => {
    const store = { setItem: vi.fn(), getItem: vi.fn() };
    vi.stubGlobal("localStorage", store);
    vi.stubGlobal("sessionStorage", store);
    vi.stubGlobal("navigator", { onLine: false });
    await sendSos({ ...req, location: { lat: 10.5, lng: 76.2, accuracyM: 40 } }, live());
    expect(store.setItem).not.toHaveBeenCalled();
  });
  it("offline in device-only mode returns device_only and keeps queuedIds empty", async () => {
    setCurrentMode("device_only");
    vi.stubGlobal("navigator", { onLine: false });
    const f = fetchMock(json(200, okBody));
    expect(await sendSos(req, live())).toEqual({ status: "device_only" });
    expect(queuedIds()).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });
  it("switching to device-only drops any existing queue entry on retry instead of sending or re-queueing", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(await sendSos(req, live())).toEqual({ status: "queued" });
    expect(queuedIds()).toEqual([req.clientEventId]);
    setCurrentMode("device_only");
    vi.stubGlobal("navigator", { onLine: true });
    const f = fetchMock(json(200, okBody));
    expect(await sendSos(req, live())).toEqual({ status: "device_only" });
    expect(queuedIds()).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });
});
