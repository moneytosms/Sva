import { afterEach, describe, expect, it } from "vitest";
import { activeGrant, revokeAll } from "@/lib/consent/grants";
import { setCurrentMode } from "@/lib/processing/mode";
import { cloudAvailable } from "@/lib/voice/cloudSpeech";
import { allowSarvam, declineSarvam, shouldAskSarvam } from "./sarvamOffer";

const serve = (provider: "sarvam" | "azure" | null) =>
  cloudAvailable((async () =>
    Response.json({
      schemaVersion: "1.0",
      stt: { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] },
      tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
      extraction: { provider: "rules", mode: "local", state: "ready" },
      fixturesAvailable: true,
      externalProvidersAllowed: provider !== null,
      cloud: { provider, userKeysAllowed: false },
      limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
    })) as unknown as typeof fetch);

afterEach(async () => {
  revokeAll();
  setCurrentMode("connected");
  await serve(null);
});

describe("Sarvam offer", () => {
  it("grants listening and speaking for this profile only, not the visit recording", async () => {
    await serve("sarvam");
    expect(shouldAskSarvam("p1")).toBe(true);
    allowSarvam("p1");
    expect(activeGrant("p1", "short_stt")?.route).toBe("sarvam");
    expect(activeGrant("p1", "playback")?.route).toBe("sarvam");
    expect(activeGrant("p1", "consultation_stt")).toBeNull();
    expect(shouldAskSarvam("p1")).toBe(false);
    expect(shouldAskSarvam("p2")).toBe(true);
  });

  it("does not ask again after Not now, and grants nothing", async () => {
    await serve("sarvam");
    declineSarvam("p3");
    expect(shouldAskSarvam("p3")).toBe(false);
    expect(activeGrant("p3", "playback")).toBeNull();
  });

  it("never offers or grants in device-only mode or for another provider", async () => {
    await serve("azure");
    expect(shouldAskSarvam("p4")).toBe(false);
    await serve("sarvam");
    setCurrentMode("device_only");
    expect(shouldAskSarvam("p4")).toBe(false);
    allowSarvam("p4");
    expect(activeGrant("p4", "playback")).toBeNull();
  });
});
