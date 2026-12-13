import { existsSync } from "node:fs";
import { telegramLinks, telegramLinkTokens, user } from "@sva/db";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createSpeechClient } from "../src/clients/speech";
import { createLogger } from "../src/log";
import { createTelegramBot, hashLinkToken, linkFromToken, unlinkForUser } from "../src/telegram/bot";
import { createQuickHelp, PENDING_TTL_MS, type QuickHelpDeps, type QuickHelpIdentity } from "../src/telegram/quickhelp";
import { BASE_URL, createTestCtx, signInTestUser, type TestCtx } from "./helpers/auth";

const sender = { chatId: 777n, telegramId: 777n };
const question = { text: "Sample question" };
const audio = new Uint8Array([79, 103, 103, 83]);
const profile = { id: "subject", name: "Sample", own: false, adherence: true };
const linked: QuickHelpIdentity = { id: "fixture", locale: "en-IN", link: "123", spokenAt: null };

function fixture(on = false) {
  let time = 1000;
  let current: QuickHelpIdentity | null = { ...linked, spokenAt: on ? "456" : null };
  const reply = vi.fn().mockResolvedValue(undefined);
  const deps = {
    now: () => new Date(time),
    appOrigin: "https://fixture.invalid",
    identity: vi.fn(async () => current),
    subjects: vi.fn(async () => [profile]),
    summary: vi.fn(async () => null),
    enqueue: vi.fn(async () => true),
    download: vi.fn(async () => new Uint8Array()),
    setVoice: vi.fn(async (_sender, _identity, enabled: boolean) => {
      current = { ...linked, spokenAt: enabled ? "789" : null };
      return true;
    }),
    sendVoice: vi.fn().mockResolvedValue(undefined),
    speech: {
      classify: vi.fn(async () => ({ intent: "UNSUPPORTED" })),
      transcribe: vi.fn(async () => "Sample"),
      speak: vi.fn(async () => audio),
    },
  } satisfies QuickHelpDeps;
  const help = createQuickHelp(deps);
  async function consentButton() {
    await help.voiceCommand(sender, "on", reply);
    expect(reply.mock.calls.at(-1)?.[0]).toMatch(/Sva server.*Piper/);
    return String(reply.mock.calls.at(-1)?.[1][0][0].callback_data);
  }
  return { help, deps, reply, consentButton,
    replace(next: QuickHelpIdentity | null) { current = next; },
    expire() { time += PENDING_TTL_MS; },
  };
}

describe("spoken Telegram replies", () => {
  it("stays off until a separate, single-use confirmation, then sends only the composed caption", async () => {
    const { help, deps, reply, consentButton } = fixture();
    await help.message(sender, question, reply);
    const button = await consentButton();
    await help.message(sender, question, reply);
    expect(deps.setVoice).not.toHaveBeenCalled();
    expect(deps.speech.speak).not.toHaveBeenCalled();
    await help.callback(sender, button, reply);
    await help.callback(sender, button, reply);
    expect(deps.setVoice).toHaveBeenCalledOnce();
    reply.mockClear();
    await help.message(sender, question, reply);
    expect(deps.speech.speak).toHaveBeenCalledExactlyOnceWith("Open Sva to do that.", "en-IN");
    expect(deps.sendVoice).toHaveBeenCalledExactlyOnceWith(sender, audio, "Open Sva to do that.", expect.any(Array));
    expect(reply).not.toHaveBeenCalled();
    await help.voiceCommand(sender, "off", reply);
    await help.message(sender, question, reply);
    expect(deps.sendVoice).toHaveBeenCalledOnce();
    expect(reply.mock.calls.at(-1)?.[0]).toBe("Open Sva to do that.");
  });

  it("an in-flight confirmation cannot resurrect consent after /voice off", async () => {
    const { help, deps, reply, consentButton } = fixture();
    const button = await consentButton();
    let release!: () => void;
    let signal!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const started = new Promise<void>((resolve) => { signal = resolve; });
    deps.setVoice.mockImplementationOnce(async () => {
      signal();
      await gate;
      return true;
    });
    const confirm = help.callback(sender, button, reply);
    await started;
    const disable = help.voiceCommand(sender, "off", reply);
    await Promise.resolve();
    expect(deps.setVoice).toHaveBeenCalledOnce();
    release();
    await Promise.all([confirm, disable]);
    expect(deps.setVoice.mock.calls.map((call) => call[2])).toEqual([true, false]);
  });

  it.each(["other chat", "expired", "relinked", "cancelled"])("rejects a confirmation that is %s", async (scenario) => {
    const { help, deps, reply, consentButton, replace, expire } = fixture();
    const button = await consentButton();
    if (scenario === "expired") expire();
    if (scenario === "relinked") replace({ ...linked, link: "456" });
    if (scenario === "cancelled") await help.voiceCommand(sender, "off", reply);
    await help.callback(scenario === "other chat" ? { ...sender, chatId: 42n } : sender, button, reply);
    expect(deps.setVoice.mock.calls.some(([, , enabled]) => enabled)).toBe(false);
  });

  it.each(["unlinked", "recipient", "link", "consent", "subject"])("discards pending audio on changed %s", async (scenario) => {
    const { help, deps, reply, replace } = fixture(true);
    deps.speech.speak.mockImplementationOnce(async () => {
      if (scenario === "unlinked") replace(null);
      if (scenario === "recipient") replace({ ...linked, id: "other", spokenAt: "456" });
      if (scenario === "link") replace({ ...linked, link: "other", spokenAt: "456" });
      if (scenario === "consent") replace(linked);
      if (scenario === "subject") deps.subjects.mockResolvedValue([]);
      return audio;
    });
    await help.message(sender, { text: "Did Sample take the dose?" }, reply);
    expect(deps.speech.speak).toHaveBeenCalledOnce();
    expect(deps.sendVoice).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledTimes(scenario === "consent" ? 1 : 0);
  });

  it.each(["synthesize", "send"])("falls back to the same text if %s fails", async (failure) => {
    const { help, deps, reply } = fixture(true);
    if (failure === "synthesize") deps.speech.speak.mockRejectedValueOnce(new Error());
    else deps.sendVoice.mockRejectedValueOnce(new Error());
    await help.message(sender, question, reply);
    expect(reply).toHaveBeenCalledExactlyOnceWith("Open Sva to do that.", expect.any(Array));
  });

  it("checks link again before text fallback", async () => {
    const { help, deps, reply, replace } = fixture(true);
    deps.sendVoice.mockImplementationOnce(async () => { replace(null); throw new Error(); });
    await help.message(sender, question, reply);
    expect(reply).not.toHaveBeenCalled();
  });

  it("is off by default: a linked user without consent gets text only", async () => {
    const { help, deps, reply } = fixture();
    await help.message(sender, question, reply);
    expect(reply).toHaveBeenCalledExactlyOnceWith("Open Sva to do that.", expect.any(Array));
    expect(deps.speech.speak).not.toHaveBeenCalled();
    expect(deps.sendVoice).not.toHaveBeenCalled();
  });

  it("sends urgent text first, then the same words as an optional voice note", async () => {
    const { help, deps, reply } = fixture(true);
    await help.message(sender, { text: "SOS" }, reply);
    expect(reply).toHaveBeenCalledOnce();
    const urgentText = String(reply.mock.calls[0]?.[0]);
    expect(urgentText).toContain("112");
    expect(reply).toHaveBeenCalledBefore(deps.speech.speak);
    expect(deps.speech.speak).toHaveBeenCalledExactlyOnceWith(urgentText, "en-IN");
    expect(deps.sendVoice).toHaveBeenCalledExactlyOnceWith(sender, audio, urgentText, expect.any(Array));
    expect(reply).toHaveBeenCalledBefore(deps.sendVoice);
  });

  it("delivers urgent text before synthesis and never repeats it on voice failure", async () => {
    const { help, deps, reply } = fixture(true);
    deps.speech.speak.mockRejectedValueOnce(new Error());
    await help.message(sender, { text: "SOS" }, reply);
    expect(reply).toHaveBeenCalledOnce();
    expect(reply.mock.calls[0]?.[0]).toContain("112");
    expect(reply).toHaveBeenCalledBefore(deps.speech.speak);
    expect(deps.speech.classify).not.toHaveBeenCalled();
  });
});

describe("server-only Telegram speech", () => {
  it.runIf(existsSync("/usr/bin/ffmpeg"))("converts synthesized local PCM to an Ogg Opus note without files", async () => {
    // 100 ms of silence in a mono 16 kHz PCM WAV.
    const wav = Buffer.alloc(3244);
    wav.write("RIFF");
    wav.writeUInt32LE(3236, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(16000, 24);
    wav.writeUInt32LE(32000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(3200, 40);
    const request = vi.fn<typeof fetch>(async () => new Response(wav, {
      headers: { "content-type": "audio/wav", "X-Sva-Voice": "piper" },
    }));
    const note = await createSpeechClient("https://fixture.invalid", request).speak("Sample.", "en-IN");
    expect(Buffer.from(note).toString("ascii", 0, 4)).toEqual("OggS");
    expect(Buffer.from(note).includes("OpusHead")).toBe(true);
  });

  it("rejects a response exceeding the WAV limit before reading any audio", async () => {
    const request = vi.fn<typeof fetch>(async () => new Response("fixture", {
      headers: { "content-type": "audio/wav", "X-Sva-Voice": "espeak", "content-length": String(8 * 1024 * 1024 + 1) },
    }));
    await expect(createSpeechClient("https://fixture.invalid", request).speak("Sample.", "en-IN")).rejects.toMatchObject({ reason: "unavailable" });
  });

  it.each(["sarvam", "azure", "", "piper"])("rejects nonlocal engines or broken WAV from %s without external consent", async (engine) => {
    const request = vi.fn<typeof fetch>(async () => new Response("invalid", {
      headers: { "Content-Type": "audio/wav", "X-Sva-Voice": engine },
    }));
    await expect(createSpeechClient("https://fixture.invalid", request).speak("Sample.", "hi-IN")).rejects.toMatchObject({ reason: "unavailable" });
    const [url, opts] = request.mock.calls[0]!;
    expect(String(url)).toBe("https://fixture.invalid/v1/speak");
    expect(new Headers(opts?.headers).has("X-Sva-External-Consent")).toBe(false);
    expect(opts?.redirect).toBe("error");
    expect(JSON.parse(String(opts?.body))).toEqual({ text: "Sample.", locale: "hi-IN" });
  });
});

describe.skipIf(!BASE_URL)("Telegram command entry point", () => {
  let t: TestCtx;
  beforeAll(async () => { t = await createTestCtx(); });
  afterAll(() => t?.close());
  it("persists consent only for a linked private chat and clears it on /voice off", async () => {
    const email = "voice-fixture@example.test";
    await signInTestUser(t, email);
    const [row] = await t.db.select().from(user).where(eq(user.email, email));
    await t.db.insert(telegramLinks).values({ userId: row!.id, chatId: 777n, telegramUserId: 777n });
    const bot = createTelegramBot({ db: t.db, logger: createLogger(() => {}) }, { token: "123:fixture", username: "FixtureBot" });
    const messages: unknown[] = [];
    bot.bot.api.config.use(async (_prev, method, payload) => {
      if (method === "sendMessage") messages.push(payload);
      return { ok: false, error_code: 403, description: "synthetic transport" };
    });
    const base = { message_id: 1, date: 123, from: { id: 777, is_bot: false, first_name: "Sample" },
      chat: { type: "private", id: 777, first_name: "Sample" }, entities: [{ type: "bot_command", offset: 0, length: 6 }] };
    const status = async () => (await t.db.select().from(telegramLinks).where(eq(telegramLinks.userId, row!.id)))[0]!.spokenRepliesAt;
    await bot.handleUpdate({ update_id: 1, message: { ...base, text: "/voice on" } });
    expect(await status()).toBeNull();
    const data = JSON.stringify(messages[0]).match(/v1:voice:[a-f0-9-]{36}/)?.[0];
    expect(data).toBeTruthy();
    await bot.handleUpdate({ update_id: 2, callback_query: { id: "fixture", from: base.from, message: base, chat_instance: "fixture", data } });
    expect(await status()).toBeInstanceOf(Date);
    await bot.handleUpdate({ update_id: 3, message: { ...base, text: "/voice off" } });
    expect(await status()).toBeNull();

    await t.db.update(telegramLinks).set({ spokenRepliesAt: new Date() }).where(eq(telegramLinks.userId, row!.id));
    const tokenHash = hashLinkToken("test-voice-relink");
    await t.db.insert(telegramLinkTokens).values({ userId: row!.id, tokenHash, expiresAt: new Date(Date.now() + 60_000) });
    expect(await linkFromToken(t.db, { tokenHash, telegramUserId: 778n, chatId: 778n, now: new Date() })).toBe("linked");
    expect(await status()).toBeNull();
    await t.db.update(telegramLinks).set({ spokenRepliesAt: new Date() }).where(eq(telegramLinks.userId, row!.id));
    await unlinkForUser(t.db, row!.id, new Date());
    expect(await status()).toBeNull();
  });
});
