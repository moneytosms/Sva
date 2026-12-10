import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { askCopy } from "../lib/ayu/answer";
import { sourceLabel } from "../components/consultation/labels";
import { createT } from "../lib/i18n/t";
import { type AudioLike, SpeechPlayer, type Voice } from "../lib/voice/player";
import { CloudSpeechSection } from "../app/settings/CloudSpeechSection";
import { cloudAvailable, cloudSpeechHeaders, writeCloudPlayback, writeSarvamKey } from "../lib/voice/cloudSpeech";

// The section reads state through hooks; the test pins them: the capability check is "done" (the
// only state that starts as null) and effects do not run, so the module state set below is what renders.
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  useState: (init: unknown) => [typeof init === "function" ? (init as () => unknown)() : init === null ? true : init, () => {}],
  useEffect: () => {},
}));
vi.mock("@/lib/i18n", () => ({ useT: () => createT("en-IN") }));

const caps = (cloud: { provider: "sarvam" | "azure" | null; userKeysAllowed: boolean }, external = true) => ({
  schemaVersion: "1.0",
  stt: { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] },
  tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
  extraction: { provider: "rules", mode: "local", state: "ready" },
  fixturesAvailable: true,
  externalProvidersAllowed: external,
  cloud,
  limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
});
const serve = (c: ReturnType<typeof caps>) => cloudAvailable((async () => Response.json(c)) as unknown as typeof fetch);
const html = () => renderToStaticMarkup(createElement(CloudSpeechSection));

afterEach(async () => {
  writeCloudPlayback(false);
  writeSarvamKey("");
  await serve(caps({ provider: null, userKeysAllowed: false }, false));
});

describe("cloud speech section", () => {
  it("names Sarvam, shows the processing place and the key field when user keys are allowed", async () => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: true }));
    const out = html();
    expect(out).toContain("Cloud speech (Sarvam AI)");
    expect(out).toContain("outside the Sva server");
    expect(out).toContain('id="sarvam-key"');
  });

  it("names Azure and has no key input, and headers never carry a user key", async () => {
    await serve(caps({ provider: "azure", userKeysAllowed: false }));
    writeCloudPlayback(true);
    writeSarvamKey("sk-user-1");
    const out = html();
    expect(out).toContain("Microsoft Azure Speech");
    expect(out).not.toContain('id="sarvam-key"');
    expect(cloudSpeechHeaders()).toEqual({ "X-Sva-External-Consent": "true" });
  });

  it("hides the key field for Sarvam when the server keeps user keys off", async () => {
    await serve(caps({ provider: "sarvam", userKeysAllowed: false }));
    expect(html()).not.toContain('id="sarvam-key"');
  });

  it("stays hidden when no provider is reported", async () => {
    await serve(caps({ provider: null, userKeysAllowed: false }));
    expect(html()).toBe("");
  });
});


const wav = () => {
  const b = new Uint8Array(200);
  b.set([..."RIFF"].map((c) => c.charCodeAt(0)), 0);
  b.set([..."WAVE"].map((c) => c.charCodeAt(0)), 8);
  return new Blob([b], { type: "audio/wav" });
};

function player(speechHeaders?: () => Record<string, string>, fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response())) {
  const voices: Voice[] = [];
  const audio: AudioLike = { src: "", onended: null, onerror: null, play: async () => {}, pause: () => {} };
  const p = new SpeechPlayer({
    fetch: fetchMock as unknown as typeof fetch,
    createAudio: () => audio,
    createUrl: () => "blob:x",
    revokeUrl: () => {},
    onState: () => {},
    onVoice: (v) => voices.push(v),
    speechHeaders,
  });
  return { p, voices };
}

describe("speech request headers", () => {
  it("replays local audio after cloud consent is turned off", async () => {
    let consent = true;
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => new Response(wav(), {
      headers: { "content-type": "audio/wav", "x-sva-voice": new Headers(init?.headers).has("X-Sva-External-Consent") ? "sarvam" : "espeak" },
    }));
    const { p, voices } = player((): Record<string, string> => consent ? { "X-Sva-External-Consent": "true" } : {}, fetchMock);
    await p.speak("Hello.", "en-IN");
    consent = false;
    await p.speak("Hello.", "en-IN");
    expect(voices).toEqual(["sarvam", "espeak"]);
  });

  it("sends the consent and key headers only when the provider supplies them", async () => {
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(wav(), { headers: { "content-type": "audio/wav", "x-sva-voice": "sarvam" } }));
    const cloud = player(() => ({ "X-Sva-External-Consent": "true", "X-Sarvam-Key": "sk-1" }), fetchMock);
    await cloud.p.speak("Hello.", "en-IN");
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({
      "content-type": "application/json",
      "X-Sva-External-Consent": "true",
      "X-Sarvam-Key": "sk-1",
    });
    expect(cloud.voices).toEqual(["sarvam"]);

    const off = vi.fn(async (_url: string, _init?: RequestInit) => new Response(wav(), { headers: { "content-type": "audio/wav" } }));
    const local = player(() => ({}), off);
    await local.p.speak("Hello.", "en-IN");
    expect(off.mock.calls[0][1]?.headers).toEqual({ "content-type": "application/json" });
    expect(local.voices).toEqual(["espeak"]);
  });
});

describe("localized Ask Ayu copy", () => {
  it("has English, Malayalam and Hindi lines, and fills in the length limit", () => {
    for (const locale of ["en-IN", "ml-IN", "hi-IN"] as const) {
      const c = askCopy(locale);
      for (const line of [c.gone, c.failed, c.readFailed, c.tooLong(500)]) expect(line.length).toBeGreaterThan(0);
      expect(c.tooLong(500)).toContain("500");
    }
    expect(askCopy("ml-IN").failed).not.toBe(askCopy("en-IN").failed);
    expect(askCopy("hi-IN").gone).not.toBe(askCopy("en-IN").gone);
  });
});

describe("transcript source label", () => {
  it("names Sarvam for cloud transcripts", () => {
    expect(sourceLabel({ source: "cloud" })).toBe("Recording, transcribed by Sarvam (cloud)");
    expect(sourceLabel({ source: "local" })).toBe("Recording, transcribed by Sva");
  });
});
