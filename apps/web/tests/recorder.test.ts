import { TranscribeMetadata } from "@sva/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Grant, grant, revoke, revokeAll, stillValid } from "../lib/consent/grants";
import { cloudAvailable, cloudGrant } from "../lib/voice/cloudSpeech";
import { SessionManager } from "../lib/session/session";
import {
  attachLifecycle,
  COMMAND,
  COMMAND_LIMIT_MS,
  CONSULTATION,
  ConsultationRecorder,
  type Deps,
  draftFromTranscript,
  LIMIT_MS,
  type Mode,
  type RecorderLike,
  STOP_MARGIN_MS,
} from "../lib/voice/recorder";
import { encodeWav16k, NO_SPEECH_TIMEOUT_MS, type VadHandle, type VadOptions } from "../lib/voice/vad";

const MIME = "audio/ogg;codecs=opus";
const CAPTURE_ID = "00000009-0000-4000-8000-000000000009";
const transcript = {
  schemaVersion: "1.0",
  requestId: "00000001-0000-4000-8000-000000000001",
  source: "local",
  localeDetected: null,
  durationMs: 3000,
  segments: [
    { id: "00000006-0000-4000-8000-000000000006", text: " Take one tablet after breakfast.", startMs: 0, endMs: 2500, speaker: "unknown", attributionSource: "none" },
  ],
  warnings: [],
};
const envelope = (code: string, retryable: boolean) => ({ error: { code, message: "x", retryable }, requestId: "00000002-0000-4000-8000-000000000002" });

class FakeRecorder implements RecorderLike {
  state: "inactive" | "recording" | "paused" = "inactive";
  ondataavailable: RecorderLike["ondataavailable"] = null;
  onstop: RecorderLike["onstop"] = null;
  onerror: RecorderLike["onerror"] = null;
  constructor(readonly mimeType: string) {}
  start() {
    this.state = "recording";
  }
  pause() {
    this.state = "paused";
  }
  resume() {
    this.state = "recording";
  }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob([new Uint8Array([1, 2, 3])], { type: this.mimeType }) } as BlobEvent);
    this.onstop?.(new Event("stop"));
  }
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => ((resolve = a), (reject = b)));
  return { promise, resolve, reject };
}

function setup(opts: {
  media?: () => Promise<MediaStream>;
  mime?: string;
  current?: () => boolean;
  mode?: Mode;
  cloud?: () => Grant | null;
  createVad?: Deps["createVad"];
  vadOptions?: Deps["vadOptions"];
} = {}) {
  const m = new SessionManager("a");
  const session = m.current();
  let t = 0;
  let timers: { at: number; fn: () => void; live: boolean }[] = [];
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
  const stream = { getTracks: () => tracks } as unknown as MediaStream;
  const recorders: FakeRecorder[] = [];
  const replies: ReturnType<typeof deferred<Response>>[] = [];
  const fetchMock = vi.fn<typeof fetch>(() => {
    const d = deferred<Response>();
    replies.push(d);
    return d.promise;
  });
  const deps: Deps = {
    getUserMedia: vi.fn(opts.media ?? (async () => stream)),
    createRecorder: vi.fn(() => {
      const r = new FakeRecorder(opts.mime ?? MIME);
      recorders.push(r);
      return r;
    }),
    ...(opts.createVad ? { createVad: opts.createVad } : {}),
    ...(opts.vadOptions ? { vadOptions: opts.vadOptions } : {}),
    fetch: fetchMock,
    now: () => t,
    setTimer: (fn, ms) => {
      const e = { at: t + ms, fn, live: true };
      timers.push(e);
      return () => {
        e.live = false;
      };
    },
    uuid: () => CAPTURE_ID,
  };
  const rec = new ConsultationRecorder(session, (s) => m.isCurrent(s) && (opts.current?.() ?? true), "en-IN", deps, opts.mode, opts.cloud);
  const advance = (ms: number) => {
    t += ms;
    const due = timers.filter((x) => x.live && x.at <= t);
    timers = timers.filter((x) => !due.includes(x));
    for (const x of due) x.fn();
  };
  const tracksStopped = () => tracks.every((x) => x.stop.mock.calls.length > 0);
  const recording = async () => {
    rec.begin();
    rec.attest(true);
    await rec.start();
  };
  return { m, rec, deps, fetchMock, replies, recorders, tracks, advance, tracksStopped, recording };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

// A consent in force until revoked.
function granted(): () => Grant | null {
  const g = grant({ profileId: "a", feature: "short_stt", route: "sarvam", noticeVersion: 1 });
  return () => (stillValid(g) ? g : null);
}

describe("ConsultationRecorder", () => {
  it("never requests the microphone before the all-participants attestation", async () => {
    const { rec, deps } = setup();
    await rec.start();
    rec.begin();
    expect(rec.snapshot()).toMatchObject({ phase: "attesting", attested: false });
    await rec.start();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    rec.attest(true);
    rec.attest(false);
    await rec.start();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    rec.attest(true);
    await rec.start();
    expect(deps.getUserMedia).toHaveBeenCalledOnce();
    expect(deps.getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ video: false }));
    expect(rec.snapshot().phase).toBe("listening");
  });

  it("reports a permission denial without leaving a recorder or stream running", async () => {
    const { rec, deps, recording } = setup({ media: () => Promise.reject(new DOMException("blocked", "NotAllowedError")) });
    await recording();
    expect(rec.snapshot()).toMatchObject({ phase: "error", failure: "denied", canRetry: false });
    expect(deps.createRecorder).not.toHaveBeenCalled();
    rec.begin();
    expect(rec.snapshot()).toMatchObject({ phase: "attesting", attested: false });
  });

  it("stops the tracks of a stream granted after the user cancelled the permission prompt", async () => {
    const d = deferred<MediaStream>();
    const { rec, deps, tracks, tracksStopped } = setup({ media: () => d.promise });
    rec.begin();
    rec.attest(true);
    const starting = rec.start();
    expect(rec.snapshot().phase).toBe("requesting");
    rec.cancel();
    d.resolve({ getTracks: () => tracks } as unknown as MediaStream);
    await starting;
    expect(tracksStopped()).toBe(true);
    expect(deps.createRecorder).not.toHaveBeenCalled();
    expect(rec.snapshot().phase).toBe("cancelled");
  });

  it("counts elapsed time only while listening", async () => {
    const { rec, recorders, advance, recording } = setup();
    await recording();
    advance(10_000);
    rec.pause();
    expect(recorders[0].state).toBe("paused");
    advance(30_000);
    expect(rec.elapsed()).toBe(10_000);
    rec.resume();
    advance(5_000);
    expect(rec.elapsed()).toBe(15_000);
    expect(rec.snapshot().phase).toBe("listening");
  });

  it("stops and transcribes on its own at the 120 second limit, excluding paused time", async () => {
    const { rec, fetchMock, advance, tracksStopped, recording } = setup();
    await recording();
    advance(60_000);
    rec.pause();
    advance(300_000);
    expect(rec.snapshot().phase).toBe("paused");
    rec.resume();
    advance(LIMIT_MS - STOP_MARGIN_MS - 60_000 - 1);
    expect(rec.snapshot().phase).toBe("listening");
    advance(1);
    expect(rec.snapshot()).toMatchObject({ phase: "transcribing", autoStopped: true });
    expect(rec.elapsed()).toBe(LIMIT_MS - STOP_MARGIN_MS);
    expect(tracksStopped()).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("uploads the recorder's actual MIME type and a capture session id through the proxy", async () => {
    const { rec, fetchMock, replies, recording } = setup({ mime: "audio/mp4" });
    await recording();
    rec.stop();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/transcribe");
    expect(init?.method).toBe("POST");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    const form = init?.body as FormData;
    const audio = form.get("audio") as File;
    expect(audio.type).toBe("audio/mp4");
    expect(audio.name).toBe("consultation.m4a");
    expect(audio.size).toBe(3);
    const meta = TranscribeMetadata.parse(JSON.parse(form.get("metadata") as string));
    expect(meta).toEqual({
      purpose: "consultation",
      sessionId: CAPTURE_ID,
      localeHint: "en-IN",
      processing: "local",
      participantAttestation: true,
      externalProcessingConsent: false,
    });
    replies[0].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot().phase).toBe("done");
    expect(rec.snapshot().result?.segments).toHaveLength(1);
  });

  it("sends the language picked on the consent screen for this recording", async () => {
    const { rec, fetchMock } = setup();
    rec.begin();
    rec.attest(true);
    await rec.start("hi-IN");
    rec.stop();
    const form = fetchMock.mock.calls[0][1]?.body as FormData;
    expect(TranscribeMetadata.parse(JSON.parse(form.get("metadata") as string)).localeHint).toBe("hi-IN");
  });

  it("keeps a recording local when cloud is enabled after capture starts", async () => {
    let cloud: () => Grant | null = () => null;
    const { rec, fetchMock, recording } = setup({ cloud: () => cloud() });
    await recording();
    cloud = granted();
    rec.stop();
    const form = fetchMock.mock.calls[0][1]?.body as FormData;
    expect(TranscribeMetadata.parse(JSON.parse(form.get("metadata") as string))).toMatchObject({
      processing: "local", externalProcessingConsent: false,
    });
  });

  it("sends cloud with consent only when the cloud option is on, and expects a cloud reply", async () => {
    const metaOf = (f: ReturnType<typeof setup>["fetchMock"]) =>
      TranscribeMetadata.parse(JSON.parse((f.mock.calls[0][1]?.body as FormData).get("metadata") as string));

    const local = setup();
    await local.recording();
    local.rec.stop();
    expect(metaOf(local.fetchMock)).toMatchObject({ processing: "local", externalProcessingConsent: false });
    local.replies[0].resolve(Response.json({ ...transcript, source: "cloud" }));
    await flush();
    expect(local.rec.snapshot().failure).toBe("invalid_reply");

    const cloud = setup({ cloud: granted() });
    await cloud.recording();
    cloud.rec.stop();
    expect(metaOf(cloud.fetchMock)).toMatchObject({ processing: "cloud", externalProcessingConsent: true });
    cloud.replies[0].resolve(Response.json({ ...transcript, source: "cloud" }));
    await flush();
    expect(cloud.rec.snapshot().phase).toBe("done");
  });

  it("sends a parameterised MIME type exactly as the recorder reports it", async () => {
    const { rec, fetchMock, recording } = setup();
    await recording();
    rec.stop();
    const audio = (fetchMock.mock.calls[0][1]?.body as FormData).get("audio") as File;
    expect(audio.type).toBe(MIME);
    expect(audio.name).toBe("consultation.ogg");
  });

  it("cancel stops the tracks and the recorder and discards a late transcription", async () => {
    const a = setup();
    await a.recording();
    a.rec.cancel();
    expect(a.tracksStopped()).toBe(true);
    expect(a.recorders[0].state).toBe("inactive");
    expect(a.rec.snapshot().phase).toBe("cancelled");
    expect(a.fetchMock).not.toHaveBeenCalled();

    const b = setup();
    await b.recording();
    b.rec.stop();
    const signal = b.fetchMock.mock.calls[0][1]?.signal as AbortSignal;
    b.rec.cancel();
    expect(signal.aborted).toBe(true);
    b.replies[0].resolve(Response.json(transcript));
    await flush();
    expect(b.rec.snapshot()).toMatchObject({ phase: "cancelled", result: null });
  });

  it("a profile switch aborts the upload, stops the tracks and drops the result", async () => {
    const a = setup();
    await a.recording();
    a.m.switchTo("b");
    expect(a.tracksStopped()).toBe(true);
    expect(a.rec.snapshot().phase).toBe("cancelled");

    const b = setup();
    await b.recording();
    b.rec.stop();
    const signal = b.fetchMock.mock.calls[0][1]?.signal as AbortSignal;
    b.m.switchTo("b");
    expect(signal.aborted).toBe(true);
    b.replies[0].resolve(Response.json(transcript));
    await flush();
    expect(b.rec.snapshot()).toMatchObject({ phase: "cancelled", result: null });
    b.rec.begin();
    expect(b.rec.snapshot().phase).toBe("cancelled");
  });

  it("drops a transcription when the session is no longer current even if nothing aborted it", async () => {
    let current = true;
    const { rec, replies, recording } = setup({ current: () => current });
    await recording();
    rec.stop();
    current = false;
    replies[0].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot()).toMatchObject({ phase: "transcribing", result: null });
  });

  it("unmount and leaving the page stop the tracks; hiding the tab pauses", async () => {
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });

    const a = setup();
    const detachA = attachLifecycle(a.rec, win, doc);
    await a.recording();
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(a.rec.snapshot().phase).toBe("paused");
    detachA();
    expect(a.tracksStopped()).toBe(true);
    expect(a.rec.snapshot().phase).toBe("cancelled");

    const b = setup();
    attachLifecycle(b.rec, win, doc);
    await b.recording();
    win.dispatchEvent(new Event("pagehide"));
    expect(b.tracksStopped()).toBe(true);
    expect(b.rec.snapshot().phase).toBe("cancelled");
  });

  it("a voice service error keeps the clip in memory for a retry, then drops it", async () => {
    const { rec, fetchMock, replies, recording } = setup();
    await recording();
    rec.stop();
    replies[0].resolve(Response.json(envelope("PROVIDER_UNAVAILABLE", true), { status: 503 }));
    await flush();
    expect(rec.snapshot()).toMatchObject({ phase: "error", failure: "unavailable", canRetry: true });
    rec.retry();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const first = (fetchMock.mock.calls[0][1]?.body as FormData).get("audio") as File;
    const second = (fetchMock.mock.calls[1][1]?.body as FormData).get("audio") as File;
    expect(second.size).toBe(first.size);
    replies[1].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot().phase).toBe("done");
  });

  it("network failure is retryable; no speech is final and lets the user record again", async () => {
    const a = setup();
    await a.recording();
    a.rec.stop();
    a.replies[0].reject(new TypeError("fetch failed"));
    await flush();
    expect(a.rec.snapshot()).toMatchObject({ phase: "error", failure: "unavailable", canRetry: true });

    const b = setup();
    await b.recording();
    b.rec.stop();
    b.replies[0].resolve(Response.json(envelope("NO_SPEECH", false), { status: 422 }));
    await flush();
    expect(b.rec.snapshot()).toMatchObject({ phase: "error", failure: "no_speech", canRetry: false });
    b.rec.retry();
    expect(b.fetchMock).toHaveBeenCalledOnce();
    b.rec.begin();
    expect(b.rec.snapshot()).toMatchObject({ phase: "attesting", attested: false });
  });

  it("an unexpected reply is not shown as a transcript", async () => {
    const { rec, replies, recording } = setup();
    await recording();
    rec.stop();
    replies[0].resolve(Response.json({ ...transcript, source: "fixture" }));
    await flush();
    expect(rec.snapshot()).toMatchObject({ phase: "error", failure: "invalid_reply", result: null });
  });
});

describe("ConsultationRecorder in command mode (Ask Ayu, #19)", () => {
  it("asks for the microphone only on start, with no attestation, and stops itself at 30 s", async () => {
    const { rec, deps, advance, fetchMock, tracksStopped } = setup({ mode: COMMAND, mime: "audio/webm;codecs=opus" });
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    rec.begin();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    await rec.start();
    expect(deps.getUserMedia).toHaveBeenCalledOnce();
    expect(rec.snapshot()).toMatchObject({ phase: "listening", attested: false });
    advance(COMMAND_LIMIT_MS - STOP_MARGIN_MS - 1);
    expect(rec.snapshot().phase).toBe("listening");
    advance(1);
    expect(rec.snapshot()).toMatchObject({ phase: "transcribing", autoStopped: true });
    expect(rec.elapsed()).toBe(COMMAND_LIMIT_MS - STOP_MARGIN_MS);
    expect(tracksStopped()).toBe(true);
    const form = fetchMock.mock.calls[0][1]?.body as FormData;
    expect((form.get("audio") as File).name).toBe("command.webm");
    expect(TranscribeMetadata.parse(JSON.parse(form.get("metadata") as string))).toMatchObject({ purpose: "command", participantAttestation: false, processing: "local" });
  });

  it("elapsed never passes 0:30 and the consultation default is unchanged", async () => {
    const c = setup({ mode: COMMAND });
    c.rec.begin();
    await c.rec.start();
    c.advance(10_000);
    expect(c.rec.elapsed()).toBe(10_000);
    const d = setup();
    d.rec.begin();
    await d.rec.start();
    expect(d.deps.getUserMedia).not.toHaveBeenCalled();
    expect(d.rec.snapshot().phase).toBe("attesting");
    await d.recording();
    d.advance(COMMAND_LIMIT_MS);
    expect(d.rec.snapshot().phase).toBe("listening");
    expect(LIMIT_MS).toBe(120_000);
  });

  it("a profile switch stops a command capture and drops its transcript", async () => {
    const { m, rec, replies, tracksStopped } = setup({ mode: COMMAND });
    rec.begin();
    await rec.start();
    rec.stop();
    m.switchTo("b");
    expect(tracksStopped()).toBe(true);
    replies[0].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot().result).toBeNull();
    expect(rec.snapshot().phase).toBe("cancelled");
  });
});

describe("ConsultationRecorder with Silero VAD (#121)", () => {
  function fakeVadFactory(withSubmit = true) {
    let captured: VadOptions | null = null;
    const destroy = vi.fn(async () => {});
    const submit = vi.fn(() => {
      if (!captured) return false;
      captured.onUtterance(encodeWav16k(new Float32Array(1600)), 100);
      return true;
    });
    const createVad = vi.fn(async (opts: VadOptions): Promise<VadHandle> => {
      captured = opts;
      return withSubmit ? { destroy, submit } : { destroy };
    });
    return { createVad, destroy, submit, opts: () => captured! };
  }

  it("passes endSilenceMs from deps.vadOptions to the VAD", async () => {
    const vad = fakeVadFactory();
    const { rec } = setup({ mode: COMMAND, createVad: vad.createVad, vadOptions: () => ({ endSilenceMs: 1300 }) });
    rec.begin();
    await rec.start();
    expect(vad.opts().endSilenceMs).toBe(1300);
  });

  it("uploads audio/wav with purpose=command on utterance and releases VAD and tracks without re-arming", async () => {
    const vad = fakeVadFactory();
    const { rec, deps, fetchMock, replies, tracksStopped } = setup({ mode: COMMAND, createVad: vad.createVad });
    const phases: string[] = [];
    rec.subscribe((s) => phases.push(s.phase));

    rec.begin();
    await rec.start();
    expect(vad.createVad).toHaveBeenCalledOnce();
    expect(deps.createRecorder).not.toHaveBeenCalled();
    expect(rec.snapshot()).toMatchObject({ phase: "listening", autoEndUnavailable: false });

    vad.opts().onSpeechStart();
    const wav = encodeWav16k(new Float32Array(8000));
    vad.opts().onUtterance(wav, 500);

    expect(vad.destroy).toHaveBeenCalledOnce();
    expect(tracksStopped()).toBe(true);
    expect(phases).toContain("stopping");
    expect(rec.snapshot().phase).toBe("transcribing");
    expect(fetchMock).toHaveBeenCalledOnce();

    const form = fetchMock.mock.calls[0][1]?.body as FormData;
    const audio = form.get("audio") as File;
    expect(audio.type).toBe("audio/wav");
    expect(audio.name).toBe("command.wav");
    expect(audio.size).toBe(wav.size);
    const meta = TranscribeMetadata.parse(JSON.parse(form.get("metadata") as string));
    expect(meta).toMatchObject({ purpose: "command", participantAttestation: false, processing: "local" });

    // A second utterance after release is ignored (never re-arms).
    vad.opts().onUtterance(wav, 500);
    expect(fetchMock).toHaveBeenCalledOnce();

    replies[0].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot().phase).toBe("done");
  });

  it("ignores VAD misfires and keeps listening", async () => {
    const vad = fakeVadFactory();
    const { rec, fetchMock, tracksStopped } = setup({ mode: COMMAND, createVad: vad.createVad });
    rec.begin();
    await rec.start();
    vad.opts().onMisfire?.();
    expect(rec.snapshot().phase).toBe("listening");
    expect(vad.destroy).not.toHaveBeenCalled();
    expect(tracksStopped()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails with no_speech after 8 s of silence without onSpeechStart", async () => {
    const vad = fakeVadFactory();
    const { rec, advance, fetchMock, tracksStopped } = setup({ mode: COMMAND, createVad: vad.createVad });
    rec.begin();
    await rec.start();
    advance(NO_SPEECH_TIMEOUT_MS - 1);
    expect(rec.snapshot().phase).toBe("listening");
    advance(1);
    expect(rec.snapshot()).toMatchObject({ phase: "error", failure: "no_speech", canRetry: false });
    expect(vad.destroy).toHaveBeenCalledOnce();
    expect(tracksStopped()).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cancels the 8 s no-speech timeout once onSpeechStart fires", async () => {
    const vad = fakeVadFactory();
    const { rec, advance, fetchMock } = setup({ mode: COMMAND, createVad: vad.createVad });
    rec.begin();
    await rec.start();
    advance(2000);
    vad.opts().onSpeechStart();
    advance(NO_SPEECH_TIMEOUT_MS + 1000);
    expect(rec.snapshot().phase).toBe("listening");
    vad.opts().onUtterance(encodeWav16k(new Float32Array(3200)), 200);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("destroys VAD and stops tracks on cancel, pause, session abort, and pagehide", async () => {
    const aVad = fakeVadFactory();
    const a = setup({ mode: COMMAND, createVad: aVad.createVad });
    a.rec.begin();
    await a.rec.start();
    a.rec.cancel();
    expect(aVad.destroy).toHaveBeenCalledOnce();
    expect(a.tracksStopped()).toBe(true);
    expect(a.rec.snapshot().phase).toBe("cancelled");

    const bVad = fakeVadFactory();
    const b = setup({ mode: COMMAND, createVad: bVad.createVad });
    b.rec.begin();
    await b.rec.start();
    b.rec.pause();
    expect(bVad.destroy).toHaveBeenCalledOnce();
    expect(b.tracksStopped()).toBe(true);
    expect(b.rec.snapshot().phase).toBe("cancelled");

    const cVad = fakeVadFactory();
    const c = setup({ mode: COMMAND, createVad: cVad.createVad });
    c.rec.begin();
    await c.rec.start();
    c.m.switchTo("b");
    expect(cVad.destroy).toHaveBeenCalledOnce();
    expect(c.tracksStopped()).toBe(true);
    expect(c.rec.snapshot().phase).toBe("cancelled");

    const dVad = fakeVadFactory();
    const d = setup({ mode: COMMAND, createVad: dVad.createVad });
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
    attachLifecycle(d.rec, win, doc);
    d.rec.begin();
    await d.rec.start();
    win.dispatchEvent(new Event("pagehide"));
    expect(dVad.destroy).toHaveBeenCalledOnce();
    expect(d.tracksStopped()).toBe(true);
    expect(d.rec.snapshot().phase).toBe("cancelled");
  });

  it("destroys VAD if cancelled while createVad is still resolving", async () => {
    const d = deferred<VadHandle>();
    const destroy = vi.fn(async () => {});
    const createVad = vi.fn(() => d.promise);
    const { rec, tracksStopped } = setup({ mode: COMMAND, createVad });
    rec.begin();
    const starting = rec.start();
    await flush();
    expect(createVad).toHaveBeenCalledOnce();
    rec.cancel();
    d.resolve({ destroy });
    await starting;
    expect(destroy).toHaveBeenCalledOnce();
    expect(tracksStopped()).toBe(true);
    expect(rec.snapshot().phase).toBe("cancelled");
  });

  it("falls back to MediaRecorder push-to-talk when VAD fails to initialize", async () => {
    const createVad = vi.fn(async () => {
      throw new Error("worklet failed");
    });
    const { rec, deps, fetchMock, replies } = setup({ mode: COMMAND, createVad, mime: "audio/webm;codecs=opus" });
    rec.begin();
    await rec.start();
    expect(createVad).toHaveBeenCalledOnce();
    expect(deps.createRecorder).toHaveBeenCalledOnce();
    expect(rec.snapshot()).toMatchObject({ phase: "listening", autoEndUnavailable: true });
    rec.stop();
    expect(fetchMock).toHaveBeenCalledOnce();
    const form = fetchMock.mock.calls[0][1]?.body as FormData;
    expect((form.get("audio") as File).name).toBe("command.webm");
    replies[0].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot().phase).toBe("done");
  });

  it("submits pending speech at max-turn limit when supported, or fails with no_speech otherwise", async () => {
    const aVad = fakeVadFactory(true);
    const a = setup({ mode: COMMAND, createVad: aVad.createVad });
    a.rec.begin();
    await a.rec.start();
    aVad.opts().onSpeechStart();
    a.advance(COMMAND_LIMIT_MS - STOP_MARGIN_MS);
    expect(aVad.submit).toHaveBeenCalledOnce();
    expect(aVad.destroy).toHaveBeenCalledOnce();
    expect(a.tracksStopped()).toBe(true);
    expect(a.rec.snapshot()).toMatchObject({ phase: "transcribing", autoStopped: true });
    expect(a.fetchMock).toHaveBeenCalledOnce();

    const bVad = fakeVadFactory(false);
    const b = setup({ mode: COMMAND, createVad: bVad.createVad });
    b.rec.begin();
    await b.rec.start();
    bVad.opts().onSpeechStart();
    b.advance(COMMAND_LIMIT_MS - STOP_MARGIN_MS);
    expect(bVad.destroy).toHaveBeenCalledOnce();
    expect(b.tracksStopped()).toBe(true);
    expect(b.rec.snapshot()).toMatchObject({ phase: "error", failure: "no_speech", canRetry: false });
    expect(b.fetchMock).not.toHaveBeenCalled();
  });

  it("never calls createVad in consultation mode", async () => {
    const vad = fakeVadFactory();
    const { rec, deps, recording } = setup({ mode: CONSULTATION, createVad: vad.createVad });
    await recording();
    expect(vad.createVad).not.toHaveBeenCalled();
    expect(deps.createRecorder).toHaveBeenCalledOnce();
    expect(rec.snapshot().phase).toBe("listening");
  });

  it("drops a stale VAD transcription result when the session is no longer current", async () => {
    let current = true;
    const vad = fakeVadFactory();
    const { rec, replies } = setup({ mode: COMMAND, createVad: vad.createVad, current: () => current });
    rec.begin();
    await rec.start();
    vad.opts().onSpeechStart();
    vad.opts().onUtterance(encodeWav16k(new Float32Array(1600)), 100);
    current = false;
    replies[0].resolve(Response.json(transcript));
    await flush();
    expect(rec.snapshot()).toMatchObject({ phase: "transcribing", result: null });
  });
});

const capsFetcher = (async () =>
  Response.json({
    schemaVersion: "1.0",
    stt: { status: { provider: "faster-whisper", mode: "local", state: "ready" }, locales: ["en-IN"] },
    tts: { status: { provider: "espeak-ng", mode: "local", state: "ready" }, locales: ["en-IN"] },
    extraction: { provider: "rules", mode: "local", state: "ready" },
    fixturesAvailable: true,
    externalProvidersAllowed: true,
    cloud: { provider: "sarvam", userKeysAllowed: true },
    limits: { maxUploadBytes: 1024, maxConsultationSeconds: 120, maxCommandSeconds: 30, maxSpeakChars: 500 },
  })) as unknown as typeof fetch;

describe("cloud grants", () => {
  afterEach(async () => {
    revokeAll();
    await cloudAvailable((async () => Response.json({ nope: true })) as unknown as typeof fetch);
  });

  async function sending() {
    await cloudAvailable(capsFetcher);
    grant({ profileId: "a", feature: "short_stt", route: "sarvam", noticeVersion: 1 });
    const t = setup({ cloud: () => cloudGrant("a", "short_stt") });
    await t.recording();
    return t;
  }

  it("sends no request header, so no user key can travel", async () => {
    const t = await sending();
    t.rec.stop();
    expect(t.fetchMock.mock.calls[0][1]?.headers).toBeUndefined();
  });

  it("discards a reply that arrives after revoke and reports cancelled", async () => {
    const t = await sending();
    t.rec.stop();
    revoke("a", "short_stt");
    t.replies[0].resolve(Response.json({ ...transcript, source: "cloud" }));
    await flush();
    expect(t.rec.snapshot()).toMatchObject({ phase: "cancelled", result: null });
  });

  it("reports cancelled, not a failure, when the request fails after revoke", async () => {
    const t = await sending();
    t.rec.stop();
    revoke("a", "short_stt");
    t.replies[0].reject(new TypeError("down"));
    await flush();
    expect(t.rec.snapshot()).toMatchObject({ phase: "cancelled", canRetry: false });
  });

  it("sends nothing, not even to local, when revoked during capture or before a retry", async () => {
    const early = await sending();
    revoke("a", "short_stt");
    early.rec.stop();
    expect(early.fetchMock).not.toHaveBeenCalled();
    expect(early.rec.snapshot().phase).toBe("cancelled");

    const retry = await sending();
    retry.rec.stop();
    retry.replies[0].reject(new TypeError("down"));
    await flush();
    revoke("a", "short_stt");
    retry.rec.retry();
    expect(retry.fetchMock).toHaveBeenCalledTimes(1);
    expect(retry.rec.snapshot().phase).toBe("cancelled");
  });

  it("discards a reply that arrives after a profile switch", async () => {
    const t = await sending();
    t.rec.stop();
    t.m.switchTo("b");
    t.replies[0].resolve(Response.json({ ...transcript, source: "cloud" }));
    await flush();
    expect(t.rec.snapshot()).toMatchObject({ phase: "cancelled", result: null });
  });

  it("accepts a local reply when cloud was requested, but a local request must get local", async () => {
    const fallback = setup({ cloud: granted() });
    await fallback.recording();
    fallback.rec.stop();
    fallback.replies[0].resolve(Response.json({ ...transcript, source: "local" }));
    await flush();
    expect(fallback.rec.snapshot().phase).toBe("done");

    const local = setup();
    await local.recording();
    local.rec.stop();
    local.replies[0].resolve(Response.json({ ...transcript, source: "cloud" }));
    await flush();
    expect(local.rec.snapshot().failure).toBe("invalid_reply");
  });

  it("opens a cloud reply as a Sarvam draft", () => {
    expect(draftFromTranscript({ ...transcript, source: "cloud" } as never, "p1", "hi-IN")).toMatchObject({ source: "cloud" });
  });
});

describe("liveStream tap (#129)", () => {
  it("returns the one opened stream only while listening", async () => {
    const a = setup();
    expect(a.rec.liveStream()).toBeNull();
    await a.recording();
    expect(a.rec.liveStream()).not.toBeNull();
    expect(a.deps.getUserMedia).toHaveBeenCalledTimes(1);
    a.rec.pause();
    expect(a.rec.liveStream()).toBeNull();
    a.rec.resume();
    expect(a.rec.liveStream()).not.toBeNull();
    a.rec.stop();
    expect(a.rec.liveStream()).toBeNull();
  });

  it("is null after cancel, a recorder error and a profile switch", async () => {
    const a = setup();
    await a.recording();
    a.rec.cancel();
    expect(a.rec.liveStream()).toBeNull();

    const b = setup();
    await b.recording();
    b.recorders[0].onerror?.({} as ErrorEvent);
    expect(b.rec.snapshot().phase).toBe("error");
    expect(b.rec.liveStream()).toBeNull();

    const c = setup();
    await c.recording();
    c.m.switchTo("b");
    expect(c.rec.liveStream()).toBeNull();
  });
});

describe("draftFromTranscript", () => {
  it("opens the transcript as a local draft in the profile language with unknown speakers", () => {
    const d = draftFromTranscript(transcript as never, "p1", "ml-IN");
    expect(d).toMatchObject({ profileId: "p1", source: "local", fixtureId: null, locale: "ml-IN" });
    expect(d?.segments[0]).toMatchObject({ text: "Take one tablet after breakfast.", startMs: 0, endMs: 2500, speaker: "unknown", attributionSource: "none" });
  });
});
