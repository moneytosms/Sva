import { auditLog, careLinks, consentEvents, newId, sharedSummaries, sosEvents, subjects, telegramLinks, user } from "@sva/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { InlineKeyboardButton } from "grammy/types";
import { createLogger } from "../src/log";
import type { RenderedMessage } from "../src/notify/types";
import { handleTelegramCallback } from "../src/telegram/callbacks";
import { createTelegramChannel } from "../src/telegram/notify";
import { escapeHtml, renderTelegram, TELEGRAM_COPY, type TelegramData } from "../src/telegram/templates";
import { BASE_URL, createTestCtx, createTestUser, type TestCtx } from "./helpers/auth";

const ORIGIN_HTTPS = "https://app.example.test";

const data = (over: Partial<TelegramData> = {}): TelegramData => ({
  subjectName: "Asha",
  subjectId: "11111111-2222-4333-8444-555555555555",
  sosId: null,
  taken: 1,
  total: 2,
  time: "08:00",
  stale: false,
  hasSummary: true,
  hasLocation: false,
  locationUrl: null,
  cancelled: false,
  ...over,
});

const buttons = (xs: { url?: string; callbackData?: string }[]) => xs.map((b) => b.callbackData ?? b.url);

describe("telegram templates", () => {
  it("escapes the three HTML characters", () => {
    expect(escapeHtml("Amma <3 & co > x")).toBe("Amma &lt;3 &amp; co &gt; x");
  });

  it("renders each template in en, ml and hi without a forbidden word", () => {
    const forbidden = ["missed", "high", "normal", "monitor", "help is coming"];
    const cases = [
      renderTelegram("daily_digest", "en", data(), { appOrigin: ORIGIN_HTTPS }),
      renderTelegram("daily_digest", "en", data({ stale: true }), { appOrigin: ORIGIN_HTTPS }),
      renderTelegram("daily_digest", "en", data({ hasSummary: false }), { appOrigin: ORIGIN_HTTPS }),
      renderTelegram("missed_dose", "en", data(), { appOrigin: ORIGIN_HTTPS }),
      renderTelegram("sos_alert", "en", data({ sosId: "33333333-2222-4333-8444-555555555555" }), { appOrigin: ORIGIN_HTTPS }),
      renderTelegram("generic_update", "en", data({ cancelled: true }), { appOrigin: ORIGIN_HTTPS }),
    ];
    for (const c of cases) {
      expect(c).not.toBeNull();
      for (const w of forbidden) expect(c!.text.toLowerCase()).not.toContain(w);
    }
    for (const locale of ["ml", "hi"] as const) {
      const sos = renderTelegram("sos_alert", locale, data({ sosId: "33333333-2222-4333-8444-555555555555" }), {
        appOrigin: ORIGIN_HTTPS,
      });
      expect(sos!.text).toContain("112");
      expect(sos!.text).not.toContain("missed");
    }
    expect(cases[0]!.text).toBe("Asha: 1 of 2 doses reported taken today.");
    expect(cases[3]!.text).toBe("Asha's 08:00 dose is not reported yet.");
  });

  it("never puts a medicine label or reading into the text", () => {
    const c = renderTelegram("daily_digest", "en", data(), { appOrigin: ORIGIN_HTTPS });
    expect(c!.text).not.toContain("Metformin");
    expect(c!.text).not.toContain("120/80");
  });

  it("leaves out the app button for localhost, which Telegram rejects", () => {
    const c = renderTelegram("sos_alert", "en", data({ sosId: "33333333-2222-4333-8444-555555555555" }), { appOrigin: "https://localhost" });
    expect(c!.buttons.flat().some((b) => b.url)).toBe(false);
    expect(c!.buttons.flat().some((b) => b.callbackData)).toBe(true);
  });

  it("escapes a display name that could break the markup", () => {
    const c = renderTelegram("missed_dose", "en", data({ subjectName: "Amma <3" }), { appOrigin: null });
    expect(c!.text).toContain("Amma &lt;3");
    expect(c!.text).not.toContain("<3");
  });

  it("builds only the buttons the template allows", () => {
    const digest = renderTelegram("daily_digest", "en", data(), { appOrigin: ORIGIN_HTTPS })!;
    expect(buttons(digest.buttons)).toEqual([
      `${ORIGIN_HTTPS}/person?id=${data().subjectId}`,
      `v1:mute:${data().subjectId}`,
    ]);

    const sos = renderTelegram("sos_alert", "en", data({ sosId: "33333333-2222-4333-8444-555555555555" }), {
      appOrigin: null,
    })!;
    expect(buttons(sos.buttons)).toEqual(["v1:called:33333333-2222-4333-8444-555555555555"]);

    const withLocation = renderTelegram(
      "sos_alert",
      "en",
      data({ sosId: "33333333-2222-4333-8444-555555555555", hasLocation: true, locationUrl: "https://www.google.com/maps?q=9.59,76.52" }),
      { appOrigin: null },
    )!;
    expect(buttons(withLocation.buttons)).toContain("https://www.google.com/maps?q=9.59,76.52");

    // An http origin is rejected by Telegram, so the app button is left out.
    const http = renderTelegram("daily_digest", "en", data(), { appOrigin: "http://localhost:3000" })!;
    expect(buttons(http.buttons)).toEqual([`v1:mute:${data().subjectId}`]);
  });

  it("states the SOS limits in every locale", () => {
    for (const locale of ["en", "ml", "hi"] as const) {
      const sos = renderTelegram("sos_alert", locale, data(), { appOrigin: null })!;
      expect(sos.text).toContain("112");
      expect(TELEGRAM_COPY[locale].sos).toContain("{name}");
    }
  });
});

const msg = (over: Partial<RenderedMessage> = {}): RenderedMessage => ({
  id: newId(),
  template: "daily_digest",
  params: {},
  title: "",
  body: "",
  priority: 5,
  ...over,
});

const NOW = new Date("2026-12-11T10:00:00.000Z");

describe.skipIf(!BASE_URL)("telegram channel and callbacks", () => {
  let t: TestCtx;
  let owner: string;
  let caregiver: string;
  let subject: string;
  let linkId: string;
  const TG = 8001n;

  const consent = async (): Promise<string> => {
    const [c] = await t.db
      .insert(consentEvents)
      .values({
        userId: owner,
        subjectId: subject,
        purpose: "care_link",
        action: "granted",
        noticeVersion: "care_link.v1",
        noticeLocale: "en-IN",
        noticeHash: Buffer.from("notice"),
        channel: "web",
      })
      .returning({ id: consentEvents.id });
    return c!.id;
  };

  beforeAll(async () => {
    t = await createTestCtx();
    owner = await createTestUser(t.db);
    caregiver = await createTestUser(t.db);
    subject = newId();
    await t.db.insert(subjects).values({ id: subject, ownerUserId: owner, displayName: "Asha <3", synthetic: true });
    await t.db.insert(telegramLinks).values({ userId: caregiver, telegramUserId: TG, chatId: 9001n });
    const consentId = await consent();
    const [l] = await t.db
      .insert(careLinks)
      .values({ subjectId: subject, granteeUserId: caregiver, scopes: ["view_summary", "receive_sos", "receive_missed_dose"], grantedBy: owner, consentEventId: consentId })
      .returning({ id: careLinks.id });
    linkId = l!.id;
    const [c] = await t.db
      .insert(consentEvents)
      .values({
        userId: owner,
        subjectId: subject,
        purpose: "share_summary",
        action: "granted",
        noticeVersion: "share_summary.v1",
        noticeLocale: "en-IN",
        noticeHash: Buffer.from("notice"),
        channel: "web",
      })
      .returning({ id: consentEvents.id });
    await t.db.insert(sharedSummaries).values({
      subjectId: subject,
      createdBy: owner,
      consentEventId: c!.id,
      kind: "daily",
      schemaVersion: 1,
      payload: {
        schemaVersion: "1.0",
        subjectId: subject,
        localDate: "2026-12-11",
        timezone: "Asia/Kolkata",
        generatedAt: NOW.toISOString(),
        doses: [{ occurrenceId: "o1", medicineLabel: "Metformin", slotTime: "08:00", status: "taken" }],
        nextFollowUp: null,
        readings: null,
        emergencyCard: null,
      },
      publishedAt: NOW,
      expiresAt: new Date(NOW.getTime() + 86_400_000),
    });
  });
  afterAll(() => t?.close());

  const channel = (send: (chatId: string, text: string, kb: InlineKeyboardButton[][]) => Promise<{ ok: true } | { ok: false; retryable: boolean; reason: string }>) =>
    createTelegramChannel({ db: t.db, logger: createLogger(() => {}), appOrigin: ORIGIN_HTTPS, now: () => NOW, send });

  const sendTo = async (send: Parameters<typeof channel>[0], m: RenderedMessage) => channel(send).send(m, { recipientUserId: caregiver, locale: "en" });

  it("refuses a caregiver with no active link", async () => {
    const other = await createTestUser(t.db);
    const sender = createTelegramChannel({ db: t.db, logger: createLogger(() => {}), now: () => NOW, send: async () => ({ ok: true }) });
    const res = await sender.send(msg({ params: { subjectId: subject } }), { recipientUserId: other, locale: "en" });
    expect(res).toEqual({ ok: false, retryable: false, reason: "channel_not_linked" });
  });

  it("sends a buttoned digest with escaped text and no medicine label", async () => {
    const sent: { chatId: string; text: string; kb: InlineKeyboardButton[][] }[] = [];
    const res = await sendTo(async (chatId, text, kb) => {
      sent.push({ chatId, text, kb });
      return { ok: true };
    }, msg({ template: "daily_digest", params: { subjectId: subject, date: "2026-12-11" } }));
    expect(res).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.chatId).toBe("9001");
    expect(sent[0]!.text).toContain("Asha &lt;3");
    expect(sent[0]!.text).not.toContain("Metformin");
    const dataOf = (b: InlineKeyboardButton) => ("callback_data" in b ? b.callback_data : "url" in b ? b.url : "");
    expect(sent[0]!.kb[0]!.map(dataOf)).toContain(`v1:mute:${subject}`);
  });

  it("mutes digests and nudges but never an SOS", async () => {
    await t.db.update(telegramLinks).set({ mutedUntil: new Date(NOW.getTime() + 3_600_000) }).where(eq(telegramLinks.userId, caregiver));
    const sent: string[] = [];
    const fake = async (_c: string, text: string) => {
      sent.push(text);
      return { ok: true as const };
    };
    expect(await sendTo(fake, msg({ template: "missed_dose", params: { subjectId: subject, slotId: "slot-1" } }))).toEqual({ ok: true });
    expect(sent).toHaveLength(0);

    const [ev] = await t.db
      .insert(sosEvents)
      .values({ subjectId: subject, clientEventId: newId(), triggeredBy: owner, status: "pending", sendAfter: NOW, approxLat: "9.59", approxLng: "76.52", createdAt: NOW })
      .returning({ id: sosEvents.id });
    await sendTo(fake, msg({ template: "sos_alert", params: { sosId: ev!.id, subjectId: subject } }));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("112");
    await t.db.update(telegramLinks).set({ mutedUntil: null }).where(eq(telegramLinks.userId, caregiver));
  });

  it("maps 429 to a retryable failure and a blocked bot to a final one", async () => {
    const retry = await sendTo(async () => ({ ok: false, retryable: true, reason: "rate_limited" }), msg({ params: { subjectId: subject } }));
    expect(retry).toEqual({ ok: false, retryable: true, reason: "rate_limited" });
    const blocked = await sendTo(async () => ({ ok: false, retryable: false, reason: "telegram_blocked" }), msg({ params: { subjectId: subject } }));
    expect(blocked).toEqual({ ok: false, retryable: false, reason: "telegram_blocked" });
  });

  it("returns content_missing for an unknown subject", async () => {
    const res = await sendTo(async () => ({ ok: true }), msg({ params: { subjectId: newId() } }));
    expect(res).toEqual({ ok: false, retryable: false, reason: "content_missing" });
  });

  const callback = (from: bigint, data: string) =>
    handleTelegramCallback(
      { db: t.db, logger: createLogger(() => {}), now: () => NOW },
      { fromTelegramUserId: from, data, edit: async (line) => void edits.push(line) },
    );
  const edits: string[] = [];

  it("ignores malformed data, an unlinked sender and a missing scope", async () => {
    edits.length = 0;
    expect(await callback(TG, "v1:called:nope")).toBe("ignored");
    expect(await callback(9999n, `v1:called:${newId()}`)).toBe("ignored");
    const [ev] = await t.db
      .insert(sosEvents)
      .values({ subjectId: subject, clientEventId: newId(), triggeredBy: owner, status: "sent", sendAfter: NOW, createdAt: NOW })
      .returning({ id: sosEvents.id });
    // Revoke the link scopes, so the account has no permission on this subject.
    await t.db.update(careLinks).set({ scopes: [] }).where(eq(careLinks.id, linkId));
    expect(await callback(TG, `v1:called:${ev!.id}`)).toBe("ignored");
    expect(await callback(TG, `v1:mute:${subject}`)).toBe("ignored");
    expect(edits).toHaveLength(0);
    expect(await t.db.select().from(auditLog).where(eq(auditLog.action, "sos.ack"))).toHaveLength(0);
    await t.db.update(careLinks).set({ scopes: ["view_summary", "receive_sos", "receive_missed_dose"] }).where(eq(careLinks.id, linkId));
  });

  it("records called and mute only for the linked caregiver", async () => {
    edits.length = 0;
    const [ev] = await t.db
      .insert(sosEvents)
      .values({ subjectId: subject, clientEventId: newId(), triggeredBy: owner, status: "sent", sendAfter: NOW, createdAt: NOW })
      .returning({ id: sosEvents.id });
    expect(await callback(TG, `v1:called:${ev!.id}`)).toBe("ok");
    const acks = await t.db.select().from(auditLog).where(eq(auditLog.action, "sos.ack"));
    expect(acks).toHaveLength(1);
    expect(acks[0]!.resourceId).toBe(ev!.id);
    expect(edits.at(-1)).toContain("called");

    expect(await callback(TG, `v1:mute:${subject}`)).toBe("ok");
    const [link] = await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, caregiver));
    expect(link!.mutedUntil?.getTime()).toBe(NOW.getTime() + 24 * 3_600_000);
    expect(await t.db.select().from(auditLog).where(eq(auditLog.action, "telegram.mute"))).toHaveLength(1);
    expect(edits.at(-1)).toContain("Muted");
    await t.db.update(telegramLinks).set({ mutedUntil: null }).where(eq(telegramLinks.userId, caregiver));
  });

  it("keeps the recipient locale for the callback line", async () => {
    await t.db.update(user).set({ locale: "ml-IN" }).where(eq(user.id, caregiver));
    edits.length = 0;
    expect(await callback(TG, `v1:mute:${subject}`)).toBe("ok");
    expect(edits.at(-1)).toBe("1 ദിവസത്തേക്ക് മ്യൂട്ട് ചെയ്തു.");
    await t.db.update(user).set({ locale: null }).where(eq(user.id, caregiver));
    await t.db.update(telegramLinks).set({ mutedUntil: null }).where(eq(telegramLinks.userId, caregiver));
  });
});
