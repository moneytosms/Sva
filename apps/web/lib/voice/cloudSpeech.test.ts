import { afterEach, describe, expect, it, vi } from "vitest";
import { grant, revoke, revokeAll } from "@/lib/consent/grants";
import { setCurrentMode } from "@/lib/processing/mode";
import { cloudAvailable, cloudGrant, cloudProviderName, cloudSpeechActive, cloudSpeechHeaders } from "./cloudSpeech";

const caps = (externalProvidersAllowed: boolean, provider: "sarvam" | "azure" | null = externalProvidersAllowed ? "sarvam" : null) => ({
  schemaVersion: "1.0",
  stt: { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] },
  tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
  extraction: { provider: "rules", mode: "local", state: "ready" },
  fixturesAvailable: true,
  externalProvidersAllowed,
  cloud: { provider, userKeysAllowed: false },
  limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
});

const serve = (body: unknown) => cloudAvailable((async () => Response.json(body)) as unknown as typeof fetch);
const allow = (profileId: string, feature: "short_stt" | "consultation_stt" | "playback", route = "sarvam") =>
  grant({ profileId, feature, route, noticeVersion: 1 });

afterEach(async () => {
  revokeAll();
  setCurrentMode("connected");
  await serve(caps(false));
});

describe("cloud speech grants", () => {
  it("sends nothing without a grant, even when the server allows", async () => {
    await serve(caps(true));
    expect(cloudSpeechHeaders("p1")).toEqual({});
    expect(cloudSpeechActive("p1", "short_stt")).toBe(false);
    expect(cloudSpeechActive("p1", "consultation_stt")).toBe(false);
  });

  it("sends nothing in device-only mode, even with a grant", async () => {
    await serve(caps(true));
    allow("p1", "playback");
    allow("p1", "short_stt");
    setCurrentMode("device_only");
    expect(cloudSpeechHeaders("p1")).toEqual({});
    expect(cloudSpeechActive("p1", "short_stt")).toBe(false);
  });

  it("gives profile B nothing for a grant of profile A", async () => {
    await serve(caps(true));
    allow("a", "playback");
    allow("a", "short_stt");
    expect(cloudSpeechHeaders("b")).toEqual({});
    expect(cloudSpeechActive("b", "short_stt")).toBe(false);
    expect(cloudSpeechHeaders(null)).toEqual({});
  });

  it("keeps playback, short and consultation grants apart", async () => {
    await serve(caps(true));
    allow("p1", "playback");
    expect(cloudSpeechHeaders("p1")).toEqual({ "X-Sva-External-Consent": "true" });
    expect(cloudSpeechActive("p1", "short_stt")).toBe(false);
    expect(cloudSpeechActive("p1", "consultation_stt")).toBe(false);
    revoke("p1", "playback");
    allow("p1", "short_stt");
    expect(cloudSpeechHeaders("p1")).toEqual({});
    expect(cloudSpeechActive("p1", "short_stt")).toBe(true);
    expect(cloudSpeechActive("p1", "consultation_stt")).toBe(false);
  });

  it("needs the server to allow, and the granted provider to be the one in use", async () => {
    allow("p1", "playback");
    expect(cloudGrant("p1", "playback")).toBeNull();
    await serve(caps(true, "azure"));
    expect(cloudSpeechHeaders("p1")).toEqual({});
    await serve(caps(true, "sarvam"));
    expect(cloudSpeechHeaders("p1")).toEqual({ "X-Sva-External-Consent": "true" });
  });
});

describe("cloudAvailable", () => {
  it("follows externalProvidersAllowed from /api/capabilities", async () => {
    const fetcher = vi.fn(async () => Response.json(caps(true)));
    await expect(cloudAvailable(fetcher as unknown as typeof fetch)).resolves.toBe(true);
    expect(fetcher).toHaveBeenCalledWith("/api/capabilities", expect.objectContaining({ cache: "no-store" }));
    expect(cloudProviderName()).toBe("sarvam");
    await expect(serve(caps(false))).resolves.toBe(false);
    expect(cloudProviderName()).toBeNull();
  });

  it("is false when the request fails, the reply is invalid or no provider is configured", async () => {
    const down = (async () => {
      throw new TypeError("down");
    }) as unknown as typeof fetch;
    await expect(cloudAvailable(down)).resolves.toBe(false);
    await expect(serve({ nope: true })).resolves.toBe(false);
    await expect(serve(caps(true, null))).resolves.toBe(false);
    expect(cloudProviderName()).toBeNull();
  });

  it("keeps the last server state when the check is aborted", async () => {
    await serve(caps(true));
    allow("p1", "short_stt");
    const ctl = new AbortController();
    ctl.abort();
    await cloudAvailable((async () => {
      throw new DOMException("aborted", "AbortError");
    }) as unknown as typeof fetch, ctl.signal);
    expect(cloudSpeechActive("p1", "short_stt")).toBe(true);
  });
});
