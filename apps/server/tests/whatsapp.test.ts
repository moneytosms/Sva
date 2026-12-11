import { featureFlags, notificationOutbox, user } from "@sva/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadEnv } from "../src/env";
import { createLogger } from "../src/log";
import { getChannel } from "../src/notify/channels";
import { registerOptionalChannels } from "../src/notify/index";
import { enqueueDemoNudge, createWhatsappChannel, isWhatsappEnabled, normalizeE164, type WaEnv } from "../src/notify/whatsapp";
import { runOnce } from "../src/notify/worker";
import { registerChannel } from "../src/notify/channels";
import { BASE_URL, createTestCtx, createTestUser, SECRET, type TestCtx } from "./helpers/auth";

const TOKEN = "EAAB-secret-token-0123456789";
const P1 = "+919000000001";
const P2 = "+919000000002";
const OUT = "+919000000009";

const wa = (o: Partial<WaEnv> = {}): WaEnv => ({
  WHATSAPP_ENABLED: "true",
  WHATSAPP_PHONE_NUMBER_ID: "1234567890",
  WHATSAPP_ACCESS_TOKEN: TOKEN,
  WHATSAPP_TEMPLATE_NAME: "sva_demo_nudge",
  WHATSAPP_TEMPLATE_LANG: "en_US",
  WHATSAPP_GRAPH_VERSION: "v99.0",
  WHATSAPP_ALLOWLIST: `${P1}, ${P2}`,
  ...o,
});

const base = { DATABASE_URL: "postgres://a/b", BETTER_AUTH_SECRET: SECRET };
const waRaw = (o: Record<string, string> = {}) => ({
  ...base,
  WHATSAPP_ENABLED: "true",
  WHATSAPP_PHONE_NUMBER_ID: "1234567890",
  WHATSAPP_ACCESS_TOKEN: TOKEN,
  WHATSAPP_TEMPLATE_NAME: "sva_demo_nudge",
  WHATSAPP_GRAPH_VERSION: "v99.0",
  WHATSAPP_ALLOWLIST: P1,
  ...o,
});

describe("normalizeE164", () => {
  it("accepts formatted numbers and rejects the rest", () => {
    expect(normalizeE164("+91 90000-00001")).toBe(P1);
    expect(normalizeE164("0091 9000000001")).toBe(P1);
    expect(normalizeE164("9000000001")).toBeNull();
    expect(normalizeE164("+0123456789")).toBeNull();
    expect(normalizeE164("+91 900")).toBeNull();
    expect(normalizeE164(null)).toBeNull();
  });
});

describe("env", () => {
  it("is off by default and needs no WhatsApp settings", () => {
    const e = loadEnv(base);
    expect(e.WHATSAPP_ENABLED).toBe("false");
    expect(e.WHATSAPP_TEMPLATE_LANG).toBe("en_US");
    expect(isWhatsappEnabled(e)).toBe(false);
  });

  it("accepts a complete configuration", () => {
    expect(isWhatsappEnabled(loadEnv(waRaw()))).toBe(true);
  });

  it("rejects six allowlist entries at boot", () => {
    const six = Array.from({ length: 6 }, (_, i) => `+91900000010${i}`).join(",");
    expect(() => loadEnv(waRaw({ WHATSAPP_ALLOWLIST: six }))).toThrow(/WHATSAPP_ALLOWLIST/);
    expect(() => loadEnv({ ...base, WHATSAPP_ALLOWLIST: six })).toThrow(/WHATSAPP_ALLOWLIST/);
  });

  it("rejects bad numbers and missing settings when enabled", () => {
    expect(() => loadEnv(waRaw({ WHATSAPP_ALLOWLIST: "12345" }))).toThrow(/WHATSAPP_ALLOWLIST/);
    expect(() => loadEnv(waRaw({ WHATSAPP_ALLOWLIST: "" }))).toThrow(/WHATSAPP_ALLOWLIST/);
    const rest: Record<string, string> = waRaw();
    delete rest.WHATSAPP_ACCESS_TOKEN;
    expect(() => loadEnv(rest)).toThrow(/WHATSAPP_ACCESS_TOKEN/);
  });

  it("does not echo secrets in a validation error", () => {
    try {
      loadEnv(waRaw({ WHATSAPP_ALLOWLIST: "12345" }));
    } catch (e) {
      expect(String(e)).not.toContain(TOKEN);
      expect(String(e)).not.toContain("12345,");
    }
  });
});

describe("registration", () => {
  it("adds no channel without env and never calls fetch", () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const off = registerOptionalChannels({ db: {} as never, env: loadEnv(base), logger: createLogger(() => {}) });
    expect(getChannel("whatsapp")).toBeUndefined();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    off();
  });

  it("adds the channel when env is complete and removes it again", () => {
    const off = registerOptionalChannels({ db: {} as never, env: loadEnv(waRaw()), logger: createLogger(() => {}) });
    expect(getChannel("whatsapp")?.channel).toBe("whatsapp");
    off();
    expect(getChannel("whatsapp")).toBeUndefined();
  });
});

describe.skipIf(!BASE_URL)("whatsapp channel", () => {
  let t: TestCtx;
  let logs: string[];
  let u1: string;
  let u2: string;
  let uOut: string;
  let uNone: string;
  const phone = (id: string, p: string | null) => t.db.update(user).set({ phone: p }).where(eq(user.id, id));
  const flag = (on: boolean) =>
    t.db.insert(featureFlags).values({ key: "whatsapp_demo", enabled: on }).onConflictDoUpdate({ target: featureFlags.key, set: { enabled: on } });
  const logger = () => createLogger((l) => logs.push(l), "debug");

  beforeAll(async () => {
    t = await createTestCtx();
    [u1, u2, uOut, uNone] = [await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db), await createTestUser(t.db)];
    await phone(u1, "+91 90000 00001");
    await phone(u2, P2);
    await phone(uOut, OUT);
  });
  afterAll(async () => t?.close());
  beforeEach(async () => {
    logs = [];
    await t.db.delete(notificationOutbox);
    await flag(true);
  });

  const msg = { id: "00000000-0000-0000-0000-000000000000", params: {}, template: "generic_update", title: "Sva", body: "SECRET HEALTH BODY", priority: 5 } as const;
  const send = (f: typeof fetch, env: WaEnv, uid: string) =>
    createWhatsappChannel({ db: t.db, env, logger: logger(), fetch: f }).send(msg, { recipientUserId: uid, locale: "en" });
  const ok = () => vi.fn(async (...a: [string, RequestInit]) => new Response(String(a.length > 5), { status: 200 })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
  const err = (status: number, code?: number) =>
    vi.fn(async () => new Response(JSON.stringify({ error: { code, message: `bad ${TOKEN}`, error_data: { details: OUT } } }), { status })) as unknown as typeof fetch;

  it("sends exactly a template message with no user text", async () => {
    const f = ok();
    expect(await send(f, wa(), u1)).toEqual({ ok: true });
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://graph.facebook.com/v99.0/1234567890/messages");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.parse(init.body as string)).toEqual({
      messaging_product: "whatsapp",
      to: P1.slice(1),
      type: "template",
      template: { name: "sva_demo_nudge", language: { code: "en_US" } },
    });
    expect(init.body).not.toContain("SECRET HEALTH BODY");
  });

  it("rejects a recipient off the allowlist or without a phone before any HTTP call", async () => {
    const f = ok();
    expect(await send(f, wa(), uOut)).toEqual({ ok: false, retryable: false, reason: "recipient_not_allowed" });
    expect(await send(f, wa(), uNone)).toEqual({ ok: false, retryable: false, reason: "recipient_not_allowed" });
    expect(f).not.toHaveBeenCalled();
  });

  it("does nothing when env is incomplete or the flag is off", async () => {
    const f = ok();
    expect(await send(f, wa({ WHATSAPP_ENABLED: "false" }), u1)).toMatchObject({ ok: false, reason: "disabled" });
    await flag(false);
    expect(await send(f, wa(), u1)).toMatchObject({ ok: false, retryable: false, reason: "disabled" });
    expect(f).not.toHaveBeenCalled();
  });

  it("maps provider errors and keeps secrets out of results and logs", async () => {
    expect(await send(err(400, 131030), wa(), u1)).toEqual({ ok: false, retryable: false, reason: "recipient_not_allowed" });
    expect(await send(err(429), wa(), u1)).toEqual({ ok: false, retryable: true, reason: "rate_limited" });
    expect(await send(err(503), wa(), u1)).toEqual({ ok: false, retryable: true, reason: "provider_unavailable" });
    expect(await send(err(401, 190), wa(), u1)).toEqual({ ok: false, retryable: false, reason: "provider_auth" });
    expect(await send(err(400, 100), wa(), u1)).toEqual({ ok: false, retryable: false, reason: "provider_rejected" });
    const boom = vi.fn(async () => {
      throw new Error(`down ${TOKEN}`);
    }) as unknown as typeof fetch;
    expect(await send(boom, wa(), u1)).toEqual({ ok: false, retryable: true, reason: "network_error" });
    const all = logs.join("\n");
    for (const s of [TOKEN, "9000000001", "9000000009", "SECRET HEALTH BODY"]) expect(all).not.toContain(s);
  });

  it("enqueueDemoNudge only queues allowlisted testers when enabled", async () => {
    expect(await enqueueDemoNudge(t.db, { userId: u1, dedupeKey: "demo_wa:a:1" }, wa({ WHATSAPP_ENABLED: "false" }))).toEqual({ ok: false, reason: "disabled" });
    await flag(false);
    expect(await enqueueDemoNudge(t.db, { userId: u1, dedupeKey: "demo_wa:a:1" }, wa())).toEqual({ ok: false, reason: "disabled" });
    await flag(true);
    expect(await enqueueDemoNudge(t.db, { userId: uOut, dedupeKey: "demo_wa:b:1" }, wa())).toEqual({ ok: false, reason: "recipient_not_allowed" });
    expect(await t.db.select().from(notificationOutbox)).toHaveLength(0);
    const r = await enqueueDemoNudge(t.db, { userId: u1, dedupeKey: "demo_wa:c:1" }, wa());
    expect(r).toMatchObject({ ok: true, created: true });
    const again = await enqueueDemoNudge(t.db, { userId: u1, dedupeKey: "demo_wa:c:1" }, wa());
    expect(again).toMatchObject({ ok: true, created: false });
    const rows = await t.db.select().from(notificationOutbox);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ channel: "whatsapp", template: "generic_update", params: {}, priority: 5, recipientUserId: u1 });
  });

  it("the worker delivers a nudge and last_error holds only a reason code", async () => {
    const f = err(400, 131030);
    const off = registerChannel(createWhatsappChannel({ db: t.db, env: wa(), logger: logger(), fetch: f }));
    try {
      await enqueueDemoNudge(t.db, { userId: u2, dedupeKey: "demo_wa:d:1" }, wa());
      expect(await runOnce({ db: t.db, logger: logger() })).toEqual({ sent: 0, retried: 0, dead: 1 });
      const [row] = await t.db.select().from(notificationOutbox);
      expect(row?.status).toBe("dead");
      expect(row?.lastError).toBe("recipient_not_allowed");
      const all = logs.join("\n") + JSON.stringify(row);
      for (const s of [TOKEN, "9000000002", P2.slice(1)]) expect(all).not.toContain(s);
    } finally {
      off();
    }
  });
});
