import { afterEach, describe, expect, it, vi } from "vitest";
import { dropQueued, queuedIds, sendSos, setSosTransport, type SosAlertRequest, type SosTransport } from "@/lib/sos/send";

const req: SosAlertRequest = { clientEventId: "11111111-1111-4111-8111-111111111111", subjectId: "p1", triggeredAt: "2026-12-11T00:00:00.000Z", location: null };
const live = () => new AbortController().signal;

const fake = (send: SosTransport["send"]): SosTransport => ({ send: vi.fn(send), cancel: vi.fn(async () => ({ status: "cancelled" as const })) });

afterEach(() => {
  vi.unstubAllGlobals();
  for (const id of queuedIds()) dropQueued(id);
});

describe("sendSos", () => {
  it("the default transport reports not signed in", async () => {
    expect(await sendSos(req, live())).toEqual({ status: "not_signed_in" });
  });
  it("passes the request and signal to the transport once", async () => {
    const t = fake(async () => ({ status: "sent", sosId: "s1", recipients: 2 }));
    setSosTransport(t);
    const signal = live();
    expect(await sendSos(req, signal)).toEqual({ status: "sent", sosId: "s1", recipients: 2 });
    expect(t.send).toHaveBeenCalledTimes(1);
    expect(t.send).toHaveBeenCalledWith(req, signal);
  });
  it("a throwing transport is a retryable failure, not an exception", async () => {
    setSosTransport(fake(async () => Promise.reject(new Error("net"))));
    expect(await sendSos(req, live())).toEqual({ status: "failed", retryable: true });
  });
  it("an aborted session never reaches the transport", async () => {
    const t = fake(async () => ({ status: "sent", sosId: "s", recipients: 1 }));
    setSosTransport(t);
    const c = new AbortController();
    c.abort();
    expect(await sendSos(req, c.signal)).toEqual({ status: "failed", retryable: false });
    expect(t.send).not.toHaveBeenCalled();
  });
});

describe("offline queue", () => {
  it("offline queues without calling the transport, online retry sends once and clears the entry", async () => {
    const t = fake(async () => ({ status: "sent", sosId: "s1", recipients: 1 }));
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
});
