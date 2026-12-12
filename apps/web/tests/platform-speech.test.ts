import { describe, expect, it } from "vitest";
import {
  MAX_UTTERANCE_SAMPLES,
  type LocalTranscript,
  SpeechUnavailable,
  assertUtterance,
  createFakeSpeech,
} from "../lib/platform/speech";

const transcript = (text: string): LocalTranscript => ({
  text,
  words: [{ text, startMs: 0, endMs: 400 }],
  locale: "ml-IN",
  uncertain: false,
});

describe("assertUtterance", () => {
  it("rejects an empty utterance", () => {
    expect(() => assertUtterance(new Int16Array(0))).toThrow(RangeError);
  });

  it("rejects one sample over the 30 s limit", () => {
    expect(() => assertUtterance(new Int16Array(MAX_UTTERANCE_SAMPLES + 1))).toThrow(RangeError);
  });

  it("accepts exactly the 30 s limit", () => {
    expect(() => assertUtterance(new Int16Array(MAX_UTTERANCE_SAMPLES))).not.toThrow();
  });
});

describe("createFakeSpeech", () => {
  it("returns scripted transcripts in order and records each call", async () => {
    const speech = createFakeSpeech({ transcripts: [transcript("one"), transcript("two")] });
    const signal = new AbortController().signal;
    const pcm = new Int16Array(16_000);

    expect((await speech.transcribe(pcm, "ml-IN", signal)).text).toBe("one");
    expect((await speech.transcribe(pcm, "ml-IN", signal)).text).toBe("two");
    expect(speech.calls[0]).toEqual({ method: "transcribe", locale: "ml-IN" });
  });

  it("rejects transcribe with AbortError when the signal is already aborted", async () => {
    const speech = createFakeSpeech({ transcripts: [transcript("never")] });
    const controller = new AbortController();
    controller.abort();

    await expect(speech.transcribe(new Int16Array(16_000), "ml-IN", controller.signal)).rejects.toMatchObject({
      name: "AbortError",
    });
  });

  it("rejects a pending transcribe with AbortError when the signal aborts", async () => {
    const speech = createFakeSpeech({});
    const controller = new AbortController();

    const pending = speech.transcribe(new Int16Array(16_000), "ml-IN", controller.signal);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("resolves synthesize to a silent audio/wav Blob and records the call", async () => {
    const speech = createFakeSpeech({});
    const blob = await speech.synthesize("namaste", "hi-IN", new AbortController().signal);

    expect(blob.type).toBe("audio/wav");
    expect(blob.size).toBe(44);
    expect(speech.calls).toEqual([{ method: "synthesize", locale: "hi-IN" }]);
  });

  it("returns the scripted readiness, defaulting to a ready fake engine", async () => {
    const defaults = createFakeSpeech({});
    expect(await defaults.readiness("ml-IN", "stt")).toEqual({ state: "ready", engine: "fake", version: "0" });

    const scripted = createFakeSpeech({
      readiness: { state: "missing", reason: "asset_missing" },
    });
    expect(await scripted.readiness("ml-IN", "tts")).toEqual({ state: "missing", reason: "asset_missing" });
  });

  it("reports the processing place as device", () => {
    expect(createFakeSpeech({}).processingPlace).toBe("device");
  });
});

describe("SpeechUnavailable", () => {
  it("keeps the readiness it was built with", () => {
    const readiness = { state: "missing", reason: "unsupported_device" } as const;
    const error = new SpeechUnavailable(readiness);

    expect(error.readiness).toBe(readiness);
    expect(error.name).toBe("SpeechUnavailable");
  });
});
