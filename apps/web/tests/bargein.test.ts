import { describe, expect, it, vi } from "vitest";
import { BARGE_MIN_SPEECH_MS, BARGE_THRESHOLD, createBargeIn, SELF_TRIGGER_WINDOW_MS } from "../lib/voice/bargein";
import type { VadHandle, VadOptions } from "../lib/voice/vad";

function setup(stream: "ok" | "none" = "ok", strikes?: { early: number }, vadLoadMs = 0) {
  let clock = 0;
  const timers: { at: number; fn: () => void; live: boolean }[] = [];
  const tracksStopped = vi.fn();
  const fakeStream = { getTracks: () => [{ stop: tracksStopped }] } as unknown as MediaStream;
  const destroy = vi.fn();
  const vads: VadOptions[] = [];
  const createVad = vi.fn(async (o: VadOptions): Promise<VadHandle> => {
    vads.push(o);
    clock += vadLoadMs;
    return { destroy };
  });
  const onBargeIn = vi.fn();
  const onSelfTrigger = vi.fn();
  const getStream = vi.fn(async () => (stream === "ok" ? fakeStream : null));
  const b = createBargeIn({
    getStream,
    onBargeIn,
    onSelfTrigger,
    now: () => clock,
    createVad,
    strikes,
    setTimer: (fn, ms) => {
      const t = { at: clock + ms, fn, live: true };
      timers.push(t);
      return () => {
        t.live = false;
      };
    },
  });
  const advance = (ms: number) => {
    clock += ms;
    for (const t of timers) {
      if (!t.live || t.at > clock) continue;
      t.live = false;
      t.fn();
    }
  };
  const last = () => vads[vads.length - 1];
  return { b, advance, createVad, destroy, tracksStopped, onBargeIn, onSelfTrigger, getStream, last };
}

describe("barge-in", () => {
  it("does not arm when no stream is available", async () => {
    const s = setup("none");
    await s.b.arm();
    expect(s.createVad).not.toHaveBeenCalled();
  });

  it("arm resolves false without a stream and true once listening", async () => {
    expect(await setup("none").b.arm()).toBe(false);
    expect(await setup().b.arm()).toBe(true);
  });

  it("counts early fires across handles that share strikes (one handle per playback)", async () => {
    const strikes = { early: 0 };
    const first = setup("ok", strikes);
    await first.b.arm();
    first.last().onSpeechStart();
    first.advance(BARGE_MIN_SPEECH_MS);
    const second = setup("ok", strikes);
    await second.b.arm();
    second.last().onSpeechStart();
    second.advance(BARGE_MIN_SPEECH_MS);
    expect(first.onBargeIn).toHaveBeenCalledTimes(1);
    expect(second.onSelfTrigger).toHaveBeenCalledTimes(1);
    expect(second.onBargeIn).not.toHaveBeenCalled();
  });

  it("starts the self-trigger window when the VAD is ready, not when arming began", async () => {
    const strikes = { early: 0 };
    for (let i = 0; i < 2; i++) {
      const s = setup("ok", strikes, 2000);
      await s.b.arm();
      s.last().onSpeechStart();
      s.advance(BARGE_MIN_SPEECH_MS);
    }
    expect(strikes.early).toBe(2);
  });

  it("arms a VAD with threshold 0.8 and 400 ms minimum speech", async () => {
    const s = setup();
    await s.b.arm();
    expect(s.last().positiveSpeechThreshold).toBe(BARGE_THRESHOLD);
    expect(s.last().minSpeechMs).toBe(BARGE_MIN_SPEECH_MS);
  });

  it("ignores a misfire shorter than the minimum", async () => {
    const s = setup();
    await s.b.arm();
    s.advance(2000);
    s.last().onSpeechStart();
    s.advance(200);
    s.last().onMisfire?.();
    s.advance(1000);
    expect(s.onBargeIn).not.toHaveBeenCalled();
  });

  it("fires once after sustained speech, then releases", async () => {
    const s = setup();
    await s.b.arm();
    s.advance(2000);
    s.last().onSpeechStart();
    s.advance(BARGE_MIN_SPEECH_MS);
    expect(s.onBargeIn).toHaveBeenCalledTimes(1);
    expect(s.destroy).toHaveBeenCalledTimes(1);
    expect(s.tracksStopped).toHaveBeenCalledTimes(1);
    s.advance(5000);
    expect(s.onBargeIn).toHaveBeenCalledTimes(1);
  });

  it("calls onSelfTrigger on the second early fire", async () => {
    const s = setup();
    await s.b.arm();
    s.last().onSpeechStart();
    s.advance(BARGE_MIN_SPEECH_MS);
    expect(s.onBargeIn).toHaveBeenCalledTimes(1);
    expect(SELF_TRIGGER_WINDOW_MS).toBeGreaterThanOrEqual(BARGE_MIN_SPEECH_MS);
    await s.b.arm();
    s.last().onSpeechStart();
    s.advance(BARGE_MIN_SPEECH_MS);
    expect(s.onSelfTrigger).toHaveBeenCalledTimes(1);
    expect(s.onBargeIn).toHaveBeenCalledTimes(1);
  });

  it("a late fire resets the early count", async () => {
    const s = setup();
    await s.b.arm();
    s.last().onSpeechStart();
    s.advance(BARGE_MIN_SPEECH_MS);
    await s.b.arm();
    s.advance(SELF_TRIGGER_WINDOW_MS);
    s.last().onSpeechStart();
    s.advance(BARGE_MIN_SPEECH_MS);
    await s.b.arm();
    s.last().onSpeechStart();
    s.advance(BARGE_MIN_SPEECH_MS);
    expect(s.onSelfTrigger).not.toHaveBeenCalled();
    expect(s.onBargeIn).toHaveBeenCalledTimes(3);
  });

  it("disarm destroys the VAD, stops tracks and cancels a pending fire", async () => {
    const s = setup();
    await s.b.arm();
    s.last().onSpeechStart();
    s.b.disarm();
    expect(s.destroy).toHaveBeenCalledTimes(1);
    expect(s.tracksStopped).toHaveBeenCalledTimes(1);
    s.advance(5000);
    expect(s.onBargeIn).not.toHaveBeenCalled();
  });

  it("disarm while the stream is opening releases that stream", async () => {
    const s = setup();
    const p = s.b.arm();
    s.b.disarm();
    await p;
    expect(s.createVad).not.toHaveBeenCalled();
    expect(s.tracksStopped).toHaveBeenCalledTimes(1);
  });

  it("arming twice arms once", async () => {
    const s = setup();
    await Promise.all([s.b.arm(), s.b.arm()]);
    await s.b.arm();
    expect(s.getStream).toHaveBeenCalledTimes(1);
    expect(s.createVad).toHaveBeenCalledTimes(1);
  });

  it("never calls fetch", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.reject(new Error("no network")));
    const s = setup();
    await s.b.arm();
    s.last().onSpeechStart();
    s.last().onUtterance(new Blob(["x"]), 1000);
    s.advance(BARGE_MIN_SPEECH_MS);
    expect(f).not.toHaveBeenCalled();
    f.mockRestore();
  });
});
