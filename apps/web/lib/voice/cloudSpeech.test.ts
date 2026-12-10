import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cloudAvailable,
  cloudProviderName,
  cloudSpeechActive,
  cloudSpeechHeaders,
  readCloudSpeech,
  readSarvamKey,
  sarvamKeyHeaders,
  userKeysAllowed,
  writeCloudSpeech,
  writeCloudPlayback,
  writeSarvamKey,
} from "./cloudSpeech";

const allowed = (async () => Response.json(caps(true))) as unknown as typeof fetch;

afterEach(async () => {
  writeCloudSpeech(false);
  writeCloudPlayback(false);
  writeSarvamKey("");
  await cloudAvailable((async () => Response.json(caps(false))) as unknown as typeof fetch);
});

describe("cloud speech preference", () => {
  it("is off by default and follows the toggle in memory only", () => {
    expect(readCloudSpeech()).toBe(false);
    writeCloudSpeech(true);
    expect(readCloudSpeech()).toBe(true);
    writeCloudSpeech(false);
    expect(readCloudSpeech()).toBe(false);
  });
});

const caps = (externalProvidersAllowed: boolean, keys = true) => ({
  schemaVersion: "1.0",
  stt: { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] },
  tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
  extraction: { provider: "rules", mode: "local", state: "ready" },
  fixturesAvailable: true,
  externalProvidersAllowed,
  cloud: { provider: externalProvidersAllowed ? "sarvam" : null, userKeysAllowed: externalProvidersAllowed && keys },
  limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
});

describe("cloudAvailable", () => {
  it("follows externalProvidersAllowed from /api/capabilities", async () => {
    const fetcher = vi.fn(async () => Response.json(caps(true)));
    await expect(cloudAvailable(fetcher as unknown as typeof fetch)).resolves.toBe(true);
    expect(fetcher).toHaveBeenCalledWith("/api/capabilities", expect.objectContaining({ cache: "no-store" }));
    await expect(cloudAvailable((async () => Response.json(caps(false))) as unknown as typeof fetch)).resolves.toBe(false);
  });

  it("is false when the request fails or the reply is invalid", async () => {
    const down = (async () => {
      throw new TypeError("down");
    }) as unknown as typeof fetch;
    await expect(cloudAvailable(down)).resolves.toBe(false);
    await expect(cloudAvailable((async () => Response.json({ nope: true })) as unknown as typeof fetch)).resolves.toBe(false);
  });

  it("keeps the last server state when the check is aborted", async () => {
    await cloudAvailable(allowed);
    writeCloudSpeech(true);
    const ctl = new AbortController();
    ctl.abort();
    await cloudAvailable(((async () => {
      throw new DOMException("aborted", "AbortError");
    }) as unknown) as typeof fetch, ctl.signal);
    expect(cloudSpeechActive()).toBe(true);
  });
});

describe("cloud speech headers", () => {
  it("requires separate playback consent and keeps local recording independent", async () => {
    expect(cloudSpeechHeaders()).toEqual({});
    await cloudAvailable(allowed);
    expect(cloudSpeechHeaders()).toEqual({});
    writeCloudSpeech(true);
    expect(cloudSpeechHeaders()).toEqual({});
    writeCloudSpeech(false);
    writeCloudPlayback(true);
    expect(cloudSpeechActive()).toBe(false);
    expect(cloudSpeechHeaders()).toEqual({ "X-Sva-External-Consent": "true" });
    writeCloudPlayback(false);
    expect(cloudSpeechHeaders()).toEqual({});
  });

  it("adds the key only when one is set", async () => {
    await cloudAvailable(allowed);
    writeCloudPlayback(true);
    expect(sarvamKeyHeaders()).toEqual({});
    writeSarvamKey("sk-test-1");
    expect(cloudSpeechHeaders()).toEqual({ "X-Sva-External-Consent": "true", "X-Sarvam-Key": "sk-test-1" });
  });
});

describe("Sarvam key in memory", () => {
  it("accepts printable ASCII up to 200 characters and clears on empty", () => {
    expect(writeSarvamKey("  sk-abc  ")).toBe(true);
    expect(readSarvamKey()).toBe("sk-abc");
    expect(writeSarvamKey("x".repeat(200))).toBe(true);
    expect(writeSarvamKey("x".repeat(201))).toBe(false);
    expect(writeSarvamKey("bad\nkey")).toBe(false);
    expect(writeSarvamKey("कुंजी")).toBe(false);
    expect(readSarvamKey()).toBe("x".repeat(200));
    expect(writeSarvamKey("")).toBe(true);
    expect(readSarvamKey()).toBe("");
  });
});

describe("provider and user key capability", () => {
  it("reads the provider name and whether user keys are allowed", async () => {
    expect(cloudProviderName()).toBeNull();
    expect(userKeysAllowed()).toBe(false);
    await cloudAvailable(allowed);
    expect(cloudProviderName()).toBe("sarvam");
    expect(userKeysAllowed()).toBe(true);
    await cloudAvailable((async () => Response.json({ ...caps(true, false), cloud: { provider: "azure", userKeysAllowed: false } })) as unknown as typeof fetch);
    expect(cloudProviderName()).toBe("azure");
    expect(userKeysAllowed()).toBe(false);
  });

  it("is null when external providers are on but no provider is configured", async () => {
    const none = (async () => Response.json({ ...caps(true), cloud: { provider: null, userKeysAllowed: false } })) as unknown as typeof fetch;
    await expect(cloudAvailable(none)).resolves.toBe(false);
    expect(cloudProviderName()).toBeNull();
  });

  it("never sends a user key when the server keeps user keys off", async () => {
    await cloudAvailable((async () => Response.json(caps(true, false))) as unknown as typeof fetch);
    writeCloudPlayback(true);
    writeSarvamKey("sk-test-1");
    expect(sarvamKeyHeaders()).toEqual({});
    expect(cloudSpeechHeaders()).toEqual({ "X-Sva-External-Consent": "true" });
  });
});
