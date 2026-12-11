import { ListInboxRelayResponse } from "@sva/contracts";
import { auditLog, careLinks, consentEvents, inboxRelay, newId, notificationOutbox, sharedSummaries, sosEvents, subjects, telegramLinks } from "@sva/db";
import { count, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSpeechClient, SpeechUnavailable } from "../src/clients/speech";
import { expireInboxRelay } from "../src/routes/inbox-relay";
import { createQuickHelp, createQuickHelpDb, RELAY_TTL_MS } from "../src/telegram/quickhelp";
import { BASE_URL, createTestCtx, createTestUser, signInTestUser, type TestCtx } from "./helpers/auth";

describe("local speech transport", () => {
  it("sends validated, local-only command metadata and checks the response before using it", async () => {
    const transport = vi.fn<typeof fetch>(async (_url, init) => {
      const payload = init?.body;
      if (!(payload instanceof FormData)) throw new Error("expected multipart form");
      expect(payload.get("audio")).toMatchObject({ type: "audio/ogg", size: 2 });
      expect(JSON.parse(String(payload.get("metadata")))).toMatchObject({
        purpose: "command", processing: "local", localeHint: "ml-IN",
        participantAttestation: false, externalProcessingConsent: false,
      });
      return Response.json({
        schemaVersion: "1.0", requestId: crypto.randomUUID(), source: "local", localeDetected: "ml-IN", durationMs: 1000,
        segments: [{ id: crypto.randomUUID(), speaker: "unknown", attributionSource: "none", text: "Synthetic voice", startMs: 0, endMs: 1000 }], warnings: [],
      });
    });
    const speech = createSpeechClient("http://api:8000", transport);
    expect(await speech.transcribe(new Uint8Array([1, 2]), "audio/ogg", "ml-IN")).toBe("Synthetic voice");
    expect(transport.mock.calls[0]?.[0].toString()).toBe("http://api:8000/v1/transcribe");
    await expect(speech.transcribe(new Uint8Array(2), "audio/wav", null)).rejects.toMatchObject({ reason: "unsupported" });
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("uses no allowed references when classifying and reports unavailable on a transport failure", async () => {
    const transport = vi.fn<typeof fetch>(async (_url, init) => {
      expect(JSON.parse(String(init?.body))).toMatchObject({ allowed: [], pending: null, utterance: "What is due today?" });
      return Response.json({ schemaVersion: "1.0", requestId: crypto.randomUUID(), result: { intent: "QUERY_TODAY", clarification: null, slots: {} } });
    });
    const speech = createSpeechClient("http://api:8000", transport);
    await expect(speech.classify("What is due today?", "en-IN")).resolves.toEqual({ intent: "QUERY_TODAY" });
    transport.mockRejectedValueOnce(new Error("offline"));
    await expect(speech.classify("What is due today?", "en-IN")).rejects.toBeInstanceOf(SpeechUnavailable);
  });
});

describe.skipIf(!BASE_URL)("Telegram HTTP relay and authorization", () => {
  let ctx: TestCtx;
  let ownerId: string;
  let caregiverId: string;
  let ownerToken: string;
  let caregiverToken: string;
  const sender = { telegramId: 12n, chatId: 12n };
  const now = new Date();

  beforeAll(async () => {
    ctx = await createTestCtx();
    ownerId = await createTestUser(ctx.db, { email: "relay-owner@example.test" });
    caregiverId = await createTestUser(ctx.db, { email: "relay-caregiver@example.test" });
    ownerToken = await signInTestUser(ctx, "relay-owner@example.test");
    caregiverToken = await signInTestUser(ctx, "relay-caregiver@example.test");
    await ctx.db.insert(telegramLinks).values({ userId: caregiverId, telegramUserId: sender.telegramId, chatId: sender.chatId });
  });
  afterAll(async () => { await ctx?.close(); });

  function request(token: string, method = "GET", id?: string) {
    return ctx.app.request(`/api/v1/inbox-relay${id ? `/${id}` : ""}`, { method, headers: { Authorization: `Bearer ${token}` } });
  }

  it("only lists and acknowledges live rows owned by the signed-in account", async () => {
    const [own, expired, another] = await ctx.db.insert(inboxRelay).values([
      { userId: caregiverId, kind: "text", body: "Visible synthetic note", expiresAt: new Date(now.getTime() + RELAY_TTL_MS) },
      { userId: caregiverId, kind: "voice_transcript", body: "Expired synthetic note", expiresAt: now },
      { userId: ownerId, kind: "text", body: "Another synthetic note", expiresAt: new Date(now.getTime() + RELAY_TTL_MS) },
    ]).returning();
    expect((await request("")).status).toBe(401);
    const response = await request(caregiverToken);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ items: [expect.objectContaining({ id: own!.id, body: "Visible synthetic note" })] });
    expect((await request(caregiverToken, "DELETE", another!.id)).status).toBe(204);
    expect(await (await request(ownerToken)).json()).toMatchObject({ items: [{ id: another!.id }] });
    expect((await request(caregiverToken, "DELETE", own!.id)).status).toBe(204);
    expect((await request(caregiverToken, "DELETE", own!.id)).status).toBe(204);
    await expireInboxRelay(ctx.db, now);
    expect(await ctx.db.select().from(inboxRelay).where(eq(inboxRelay.id, expired!.id))).toEqual([]);
  });

  it("bounds the response to the oldest fifty unclaimed rows", async () => {
    const email = "relay-paging@example.test";
    const recipient = await createTestUser(ctx.db, { email });
    const token = await signInTestUser(ctx, email);
    const expiry = new Date(now.getTime() + RELAY_TTL_MS);
    const dates = Array.from({ length: 53 }, (_, index) => new Date(now.getTime() + index * 1000));
    await ctx.db.insert(inboxRelay).values(dates.reverse().map((receivedAt) => ({
      userId: recipient, kind: "text", body: "Synthetic pagination note", receivedAt, expiresAt: expiry,
    })));
    const response = await request(token);
    const body = ListInboxRelayResponse.parse(await response.json());
    expect(body.items).toHaveLength(50);
    expect(body.items.map((row) => row.receivedAt)).toEqual(
      dates.slice().reverse().slice(0, 50).map((date) => date.toISOString()),
    );
    expect((await request(token, "DELETE", "invalid-id")).status).toBe(404);
  });

  it("honors live caregiver scopes and writes only relay plus content-free audit after an explicit tap", async () => {
    const subjectId = newId();
    await ctx.db.insert(subjects).values({ id: subjectId, ownerUserId: ownerId, displayName: "Amma" });
    const [consent] = await ctx.db.insert(consentEvents).values({
      userId: ownerId, subjectId, purpose: "share_summary", action: "granted", noticeVersion: "test",
      noticeLocale: "en-IN", noticeHash: Buffer.alloc(32), channel: "web",
    }).returning();
    const [link] = await ctx.db.insert(careLinks).values({
      subjectId, granteeUserId: caregiverId, scopes: ["view_summary", "view_adherence"],
      grantedBy: ownerId, consentEventId: consent!.id,
    }).returning();
    await ctx.db.insert(sharedSummaries).values({
      subjectId, kind: "daily", schemaVersion: 1, createdBy: ownerId, consentEventId: consent!.id,
      publishedAt: now, expiresAt: new Date(now.getTime() + RELAY_TTL_MS),
      payload: {
        schemaVersion: "1.0", subjectId, localDate: "2026-12-11", timezone: "Asia/Kolkata", generatedAt: now.toISOString(),
        doses: [{ occurrenceId: "synthetic-slot", medicineLabel: "Private fixture", status: "not_reported", slotTime: "20:00" }],
        nextFollowUp: null, readings: null, emergencyCard: null,
      },
    });
    const sizes = async () => Promise.all([
      ctx.db.select({ n: count() }).from(inboxRelay),
      ctx.db.select({ n: count() }).from(auditLog),
      ctx.db.select({ n: count() }).from(sosEvents),
      ctx.db.select({ n: count() }).from(notificationOutbox),
      ctx.db.select({ n: count() }).from(sharedSummaries),
    ]).then((tables) => tables.map(([row]) => row!.n));
    const before = await sizes();
    const reply = vi.fn();
    const help = createQuickHelp({
      ...createQuickHelpDb(ctx.db), appOrigin: "https://sva.example", now: () => now,
      speech: { classify: async () => ({ intent: "QUERY_TODAY" }), transcribe: async () => "" }, download: async () => new Uint8Array(),
    });
    await help.message(sender, { text: "SOS" }, reply);
    await help.message(sender, { text: "Did Amma take her evening dose?" }, reply);
    expect(reply.mock.calls[1]?.[0]).toContain("0 of 1 doses reported taken");
    expect(reply.mock.calls[1]?.[0]).not.toContain("Private fixture");
    expect(await sizes()).toEqual(before);
    const callback = reply.mock.calls[1]?.[1][0][0].callback_data;
    await help.callback(sender, callback, reply);
    await help.callback(sender, callback, reply);
    expect(await sizes()).toEqual(before.map((n, i) => i < 2 ? n + 1 : n));
    const relayed = (await ctx.db.select().from(inboxRelay).where(eq(inboxRelay.id, callback.split(":").at(-1))))[0]!;
    expect(relayed.expiresAt.getTime() - relayed.receivedAt.getTime()).toBe(RELAY_TTL_MS);
    await ctx.db.update(careLinks).set({ status: "revoked", revokedAt: now }).where(eq(careLinks.id, link!.id));
    await help.message(sender, { text: "Did Amma take her evening dose?" }, reply);
    expect(reply.mock.calls.at(-1)?.[0]).toContain("I do not see a person called Amma shared with you");
    expect(ctx.logs.join(" ")).not.toContain("Did Amma take her evening dose?");
  });
});
