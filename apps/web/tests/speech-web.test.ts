import { afterEach, describe, expect, it, vi } from "vitest";
import { createWebSpeech } from "@/lib/platform/speech.web";
import { createFakeSpeech, MAX_UTTERANCE_SAMPLES } from "@/lib/platform/speech";
import * as transport from "@/lib/voice/speechWorker";
import * as packs from "@/lib/voice/packs";

const locale = "ml-IN";
const pcm = new Int16Array(1600);
const transcript = { text: "test", words: [{ text: "test", startMs: 0, endMs: 100 }], locale, uncertain: true };
const signal = () => new AbortController().signal;

function fakePort() {
  const postMessage = vi.fn();
  const terminate = vi.fn();
  const port: transport.SpeechPort = { onmessage: null, onerror: null, onmessageerror: null, postMessage, terminate };
  return { port, postMessage, terminate };
}

function fixture() {
  const ports: ReturnType<typeof fakePort>[] = [];
  const open = vi.fn(() => {
    const next = fakePort();
    ports.push(next);
    return next.port;
  });
  vi.stubGlobal("caches", { open: vi.fn() });
  vi.spyOn(transport, "webSpeechBinding").mockImplementation((locale, kind) => ({
    manifest: { locale, kind, version: "fixture", files: [
      { name: "sample", url: "/speech/fixture/sample", bytes: 4, sha256: "0".repeat(64) },
    ] }, engine: "test-only", open,
  }));
  const check = vi.spyOn(packs, "checkPack").mockResolvedValue("ok");
  return { speech: createWebSpeech(), ports, check, open };
}

function reply(port: transport.SpeechPort, data: unknown) {
  port.onmessage?.(new MessageEvent("message", { data }));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("browser speech", () => {
  it("never turns empty pins or stale cached data into permission to run", async () => {
    const fetch = vi.fn();
    const open = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("caches", { open });
    const speech = createWebSpeech();
    expect(speech.processingPlace).toBe("device");
    for (const kind of ["stt", "tts"] as const) {
      expect(await speech.readiness(locale, kind)).toEqual({ state: "missing", reason: "not_installed" });
    }
    await expect(speech.transcribe(pcm, locale, signal())).rejects.toMatchObject({ name: "SpeechUnavailable" });
    await expect(speech.synthesize("test", locale, signal())).rejects.toMatchObject({ name: "SpeechUnavailable" });
    expect(open).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("maps cache states and denies a failed integrity lookup", async () => {
    const { speech, check, open } = fixture();
    expect(await speech.readiness(locale, "stt")).toEqual({ state: "ready", engine: "test-only", version: "fixture" });
    check.mockResolvedValue("missing");
    expect(await speech.readiness(locale, "tts")).toEqual({ state: "missing", reason: "not_installed" });
    check.mockResolvedValue("corrupt");
    await expect(speech.transcribe(pcm, locale, signal())).rejects.toMatchObject({ readiness: { state: "missing", reason: "corrupt" } });
    check.mockRejectedValue(new Error("test"));
    expect(await speech.readiness(locale, "stt")).toMatchObject({ state: "error" });
    expect(open).not.toHaveBeenCalled();
  });

  it("aborts pending cache checks and never dispatches a late result", async () => {
    const { speech, check, open } = fixture();
    let resolve!: (value: "ok") => void;
    const gate = { promise: new Promise<"ok">((done) => { resolve = done; }) };
    check.mockReturnValue(gate.promise);
    const controller = new AbortController();
    const pending = speech.transcribe(pcm, locale, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    resolve("ok");
    await gate.promise;
    await Promise.resolve();
    expect(open).not.toHaveBeenCalled();
  });

  it("allows only one request, terminates on abort and uses a fresh worker without fetching", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const { speech, ports, open } = fixture();
    const controller = new AbortController();
    const pending = speech.transcribe(pcm, locale, controller.signal);
    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
    expect(ports[0].postMessage).toHaveBeenCalledWith({ id: 1, op: "transcribe", locale, payload: pcm });
    await expect(speech.synthesize("test", locale, signal())).rejects.toMatchObject({ readiness: { reason: "busy" } });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(ports[0].terminate).toHaveBeenCalledOnce();
    const next = speech.transcribe(pcm, locale, signal());
    await vi.waitFor(() => expect(ports).toHaveLength(2));
    reply(ports[1].port, { id: 2, ok: true, result: transcript });
    await expect(next).resolves.toEqual(transcript);
    expect(ports[1].terminate).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    { id: 2, ok: true, result: transcript },
    { id: 1, ok: true, result: { ...transcript, locale: "hi-IN" } },
    { id: 1, ok: true, result: { ...transcript, words: [{ text: "test", startMs: 20, endMs: 101 }] } },
    { id: 1, ok: true, result: { ...transcript, verified: true } },
    { id: 1, ok: false, code: "do not echo" },
  ])("discards invalid replies without exposing their contents: %#", async (data) => {
    const { speech, ports } = fixture();
    const pending = speech.transcribe(pcm, locale, signal());
    await vi.waitFor(() => expect(ports).toHaveLength(1));
    reply(ports[0].port, data);
    await expect(pending).rejects.toThrow("On-device speech is not available.");
  });

  it("returns a validated WAV blob unchanged and terminates its worker", async () => {
    const { speech, ports } = fixture();
    const wav = await createFakeSpeech({}).synthesize("test", locale, signal());
    const pending = speech.synthesize("test", locale, signal());
    await vi.waitFor(() => expect(ports).toHaveLength(1));
    reply(ports[0].port, { id: 1, ok: true, result: wav });
    await expect(pending).resolves.toBe(wav);
    expect(ports[0].terminate).toHaveBeenCalledOnce();
  });

  it("validates synthesis replies and bounds input before starting any worker", async () => {
    const { speech, ports, open } = fixture();
    await expect(speech.transcribe(new Int16Array(MAX_UTTERANCE_SAMPLES + 1), locale, signal())).rejects.toThrow(RangeError);
    await expect(speech.synthesize("𐐀".repeat(501), locale, signal())).rejects.toThrow(RangeError);
    expect(open).not.toHaveBeenCalled();
    const pending = speech.synthesize("test", locale, signal());
    await vi.waitFor(() => expect(ports).toHaveLength(1));
    expect(ports[0].postMessage).toHaveBeenCalledWith({ id: 1, op: "synthesize", locale, payload: "test" });
    reply(ports[0].port, { id: 1, ok: true, result: new Blob([new Uint8Array(44)], { type: "audio/wav" }) });
    await expect(pending).rejects.toMatchObject({ name: "SpeechUnavailable" });
  });
});
