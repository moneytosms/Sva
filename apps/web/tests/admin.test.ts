import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  canLoadAdmin,
  getAdminAccounts,
  getAdminAudit,
  getAdminFlags,
  getAdminHealth,
  getAdminOutboxStats,
  sendAdminInvite,
  setAdminFlag,
} from "../lib/account/admin";
import { clearToken, setToken } from "../lib/account/token";

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

const health = {
  db: "ok",
  api: "ok",
  uptimeSeconds: 10,
  memory: { totalBytes: 100, freeBytes: 50 },
  disk: null,
  generatedAt: "2026-12-11T05:00:00.000Z",
};
const flag = { key: "donor_circle", enabled: true, description: null, updatedAt: "2026-12-11T05:00:00.000Z" };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  await setToken("test-token");
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await clearToken();
});

describe("canLoadAdmin", () => {
  const user = (role: "user" | "admin") => ({ role }) as Parameters<typeof canLoadAdmin>[1];
  it("is false while loading", () => {
    expect(canLoadAdmin("loading", null)).toBe(false);
  });
  it("is false when signed out", () => {
    expect(canLoadAdmin("signed_out", null)).toBe(false);
  });
  it("is false for a signed-in user who is not admin", () => {
    expect(canLoadAdmin("signed_in", user("user"))).toBe(false);
  });
  it("is true only for a signed-in admin", () => {
    expect(canLoadAdmin("signed_in", user("admin"))).toBe(true);
  });
});

describe("admin fetchers", () => {
  it("getAdminHealth GETs the health path", async () => {
    fetchMock.mockResolvedValue(json(health));
    const r = await getAdminHealth();
    expect(r.ok).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/admin\/health$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("getAdminOutboxStats GETs the outbox-stats path", async () => {
    fetchMock.mockResolvedValue(json({ channels: { push: false, telegram: false, whatsappDemo: true } }));
    await getAdminOutboxStats();
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/admin\/outbox-stats$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("getAdminFlags GETs the flags path", async () => {
    fetchMock.mockResolvedValue(json({ flags: [flag] }));
    const r = await getAdminFlags();
    expect(r.ok).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/admin\/flags$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("setAdminFlag PATCHes the flags path with a JSON body", async () => {
    fetchMock.mockResolvedValue(json(flag));
    await setAdminFlag("donor_circle", true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/admin\/flags$/);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({ key: "donor_circle", enabled: true });
  });

  it("getAdminAccounts sends no query without a cursor", async () => {
    fetchMock.mockResolvedValue(json({ accounts: [], nextCursor: null }));
    await getAdminAccounts();
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/admin\/accounts$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("getAdminAccounts url-encodes the cursor", async () => {
    fetchMock.mockResolvedValue(json({ accounts: [], nextCursor: null }));
    await getAdminAccounts("a b/c+d");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/admin\/accounts\?cursor=a%20b%2Fc%2Bd$/);
  });

  it("getAdminAudit url-encodes the cursor", async () => {
    fetchMock.mockResolvedValue(json({ items: [], nextCursor: null }));
    await getAdminAudit("x&y");
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/v1\/admin\/audit\?cursor=x%26y$/);
    expect(fetchMock.mock.calls[0][1].method).toBe("GET");
  });

  it("sendAdminInvite POSTs the email and locale as JSON", async () => {
    fetchMock.mockResolvedValue(json({ sent: true }));
    const r = await sendAdminInvite("tester@example.com", "ml-IN");
    expect(r.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/admin\/invites$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ email: "tester@example.com", locale: "ml-IN" });
  });

  it("a response that fails the schema is BAD_RESPONSE", async () => {
    fetchMock.mockResolvedValue(json({ ...health, extra: true }));
    expect(await getAdminHealth()).toMatchObject({ ok: false, code: "BAD_RESPONSE" });
  });

  it("a 404 response is ok:false", async () => {
    const error = { code: "NOT_FOUND", message: "x", retryable: false };
    fetchMock.mockResolvedValue(json({ error, requestId: "00000000-0000-4000-8000-000000000001" }, 404));
    expect(await getAdminHealth()).toMatchObject({ ok: false, code: "NOT_FOUND", status: 404 });
  });

  it("passes the AbortSignal through to fetch", async () => {
    fetchMock.mockResolvedValue(json(health));
    const ac = new AbortController();
    await getAdminHealth(ac.signal);
    expect(fetchMock.mock.calls[0][1].signal).toBe(ac.signal);
  });
});
