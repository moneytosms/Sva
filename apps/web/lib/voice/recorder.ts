// Consultation capture (#11). One recorder per working session: attestation
// first, then the microphone, then one clip of at most 120 s sent once to the
// same-origin /api/transcribe proxy. Audio lives only in memory and is dropped
// after a successful upload, a final error, cancel, unmount or a session change.
// Browser APIs, fetch and the clock are injected so every transition is testable.
import { ErrorEnvelope, TranscribeResponse } from "@sva/contracts";
import type { z } from "zod";
import { MAX_SEGMENTS, type NewDraft } from "@/lib/consultation/model";
import { cleanText } from "@/lib/consultation/segments";
import type { Grant } from "@/lib/consent/grants";
import type { LocaleCode } from "@/lib/db/profiles";
import { apiUrl } from "@/lib/platform/api";
import type { Session } from "@/lib/session/session";
import { createVad, NO_SPEECH_TIMEOUT_MS, type VadHandle, type VadOptions } from "./vad";

export const LIMIT_MS = 120_000;
// The API rejects decoded audio over 120 s; stopping slightly early keeps encoder padding inside the limit.
export const STOP_MARGIN_MS = 500;
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;
// A spoken Ayu command (#19) uses the same capture with a 30 s limit and no participant attestation.
export const COMMAND_LIMIT_MS = 30_000;
export type Mode = {
  readonly purpose: "consultation" | "command";
  readonly limitMs: number;
  readonly attest: boolean;
  readonly autoEnd: boolean;
};
export const CONSULTATION: Mode = { purpose: "consultation", limitMs: LIMIT_MS, attest: true, autoEnd: false };
export const COMMAND: Mode = { purpose: "command", limitMs: COMMAND_LIMIT_MS, attest: false, autoEnd: true };
const TIMESLICE_MS = 1000;
const PREFERRED_TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];
const EXTENSIONS: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/wav": "wav" };

export type Phase =
  | "idle"
  | "attesting"
  | "requesting"
  | "listening"
  | "paused"
  | "stopping"
  | "transcribing"
  | "done"
  | "cancelled"
  | "error";

export type Failure =
  | "denied"
  | "no_mic"
  | "unsupported"
  | "recorder"
  | "too_large"
  | "unavailable"
  | "no_speech"
  | "too_long"
  | "rejected"
  | "invalid_reply";

export type Transcript = z.infer<typeof TranscribeResponse>;

export type Snapshot = {
  readonly phase: Phase;
  readonly attested: boolean;
  readonly elapsedMs: number;
  readonly since: number | null;
  readonly autoStopped: boolean;
  readonly autoEndUnavailable?: boolean;
  readonly failure: Failure | null;
  readonly canRetry: boolean;
  readonly result: Transcript | null;
};

export type RecorderLike = {
  readonly state: "inactive" | "recording" | "paused";
  readonly mimeType: string;
  ondataavailable: ((e: BlobEvent) => void) | null;
  onstop: ((e: Event) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  start(timeslice?: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
};

export type Deps = {
  getUserMedia: (c: MediaStreamConstraints) => Promise<MediaStream>;
  createRecorder: (stream: MediaStream) => RecorderLike;
  createVad?: (opts: VadOptions) => Promise<VadHandle>;
  // Read at each start so a changed setting applies to the next turn (#122).
  vadOptions?: () => Pick<VadOptions, "endSilenceMs">;
  fetch: typeof fetch;
  now: () => number;
  setTimer: (fn: () => void, ms: number) => () => void;
  uuid: () => string;
};

const INITIAL: Snapshot = {
  phase: "idle",
  attested: false,
  elapsedMs: 0,
  since: null,
  autoStopped: false,
  autoEndUnavailable: false,
  failure: null,
  canRetry: false,
  result: null,
};

const ACTIVE: Phase[] = ["requesting", "listening", "paused", "stopping", "transcribing"];

function codeFailure(code: string): Failure {
  if (code === "NO_SPEECH") return "no_speech";
  if (code === "AUDIO_TOO_LONG") return "too_long";
  if (code === "INVALID_INPUT" || code === "CONSENT_REQUIRED" || code === "UNSUPPORTED_MEDIA" || code === "UNSUPPORTED_LOCALE") return "rejected";
  if (code === "INTERNAL_ERROR") return "invalid_reply";
  return "unavailable";
}

function mediaFailure(e: unknown): Failure {
  const name = e instanceof Error || e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") return "no_mic";
  return "unsupported";
}

export class ConsultationRecorder {
  private snap: Snapshot = INITIAL;
  private stream: MediaStream | null = null;
  private rec: RecorderLike | null = null;
  private vad: VadHandle | null = null;
  private vadToken = 0;
  private speechHeard = false;
  private chunks: Blob[] = [];
  private bytes = 0;
  private clip: Blob | null = null;
  private grantAtStart: Grant | null = null;
  private ctl: AbortController | null = null;
  private disarm: (() => void) | null = null;
  private disarmNoSpeech: (() => void) | null = null;
  private readonly listeners = new Set<(s: Snapshot) => void>();

  constructor(
    private readonly session: Session,
    private readonly isCurrent: (s: Session) => boolean,
    private locale: LocaleCode,
    private readonly deps: Deps,
    private readonly mode: Mode = CONSULTATION,
    // The cloud grant in force now. Read before recording, so a later opt-in cannot change where a clip goes.
    private readonly cloud: () => Grant | null = () => null,
  ) {
    session.signal.addEventListener("abort", () => this.cancel(), { once: true });
  }

  snapshot = (): Snapshot => this.snap;

  subscribe = (fn: (s: Snapshot) => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  // The open mic stream for a level meter (#129): only while listening, so pause, stop, cancel, error and release give null.
  liveStream(): MediaStream | null {
    return this.snap.phase === "listening" ? this.stream : null;
  }

  elapsed(): number {
    const s = this.snap;
    return Math.min(this.mode.limitMs, s.elapsedMs + (s.since === null ? 0 : this.deps.now() - s.since));
  }

  private set(patch: Partial<Snapshot>): void {
    this.snap = { ...this.snap, ...patch };
    for (const fn of this.listeners) fn(this.snap);
  }

  // Read through a call so TypeScript does not keep a stale narrowing across awaits.
  private phase(): Phase {
    return this.snap.phase;
  }

  private live(): boolean {
    return !this.session.signal.aborted && this.isCurrent(this.session);
  }

  begin(): void {
    if (ACTIVE.includes(this.snap.phase) || !this.live()) return;
    this.clip = null;
    this.snap = { ...INITIAL };
    this.set({ phase: "attesting" });
  }

  attest(value: boolean): void {
    if (this.snap.phase === "attesting") this.set({ attested: value });
  }

  async start(locale = this.locale): Promise<void> {
    if (this.snap.phase !== "attesting" || (this.mode.attest && !this.snap.attested) || !this.live()) return;
    this.locale = locale;
    this.grantAtStart = this.cloud();
    this.speechHeard = false;
    this.set({ phase: "requesting", autoEndUnavailable: false });
    let stream: MediaStream;
    try {
      stream = await this.deps.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
    } catch (e) {
      if (this.phase() === "requesting") this.fail(mediaFailure(e), false);
      return;
    }
    if (this.phase() !== "requesting" || !this.live()) {
      for (const t of stream.getTracks()) t.stop();
      return;
    }
    this.stream = stream;
    if (this.mode.autoEnd && this.deps.createVad) {
      const token = ++this.vadToken;
      try {
        const vad = await this.deps.createVad({
          ...this.deps.vadOptions?.(),
          stream,
          onSpeechStart: () => {
            if (this.vadToken !== token || !this.live()) return;
            this.speechHeard = true;
            this.disarmNoSpeech?.();
            this.disarmNoSpeech = null;
          },
          onUtterance: (wav) => {
            if (this.vadToken !== token || !this.live()) return;
            const p = this.phase();
            if (p !== "listening" && p !== "stopping") return;
            this.handleVadUtterance(wav);
          },
        });
        if (this.phase() !== "requesting" || this.vadToken !== token || !this.live()) {
          void Promise.resolve(vad.destroy()).catch(() => {});
          for (const t of stream.getTracks()) t.stop();
          if (this.stream === stream) this.stream = null;
          return;
        }
        this.vad = vad;
        this.set({ phase: "listening", since: this.deps.now(), autoEndUnavailable: false });
        this.arm();
        return;
      } catch {
        if (this.phase() !== "requesting" || this.vadToken !== token || !this.live()) {
          for (const t of stream.getTracks()) t.stop();
          if (this.stream === stream) this.stream = null;
          return;
        }
        // Fall back to MediaRecorder push-to-talk if VAD or AudioWorklet fails to initialize.
        this.startMediaRecorder(stream, true);
        return;
      }
    }
    this.startMediaRecorder(stream, this.mode.autoEnd);
  }

  private startMediaRecorder(stream: MediaStream, autoEndUnavailable: boolean): void {
    try {
      const rec = this.deps.createRecorder(stream);
      this.rec = rec;
      rec.ondataavailable = (e) => this.collect(e.data);
      rec.onstop = () => this.finish();
      rec.onerror = () => this.fail("recorder", false);
      rec.start(TIMESLICE_MS);
    } catch {
      this.fail("unsupported", false);
      return;
    }
    this.set({ phase: "listening", since: this.deps.now(), autoEndUnavailable });
    this.arm();
  }

  private handleVadUtterance(wav: Blob): void {
    this.unarm();
    const elapsedMs = this.snap.since === null ? this.snap.elapsedMs : this.freeze();
    this.release();
    if (wav.size === 0) return this.fail("recorder", false);
    if (wav.size > MAX_AUDIO_BYTES) return this.fail("too_large", false);
    if (this.snap.phase === "listening") {
      this.set({ phase: "stopping", elapsedMs, since: null });
    }
    this.clip = wav;
    void this.upload();
  }

  private arm(): void {
    const left = Math.max(0, this.mode.limitMs - STOP_MARGIN_MS - this.snap.elapsedMs);
    this.disarm = this.deps.setTimer(() => this.stop(true), left);
    if (this.vad && !this.speechHeard) {
      this.disarmNoSpeech = this.deps.setTimer(() => {
        if (this.phase() === "listening" && this.vad && !this.speechHeard) {
          this.fail("no_speech", false);
        }
      }, NO_SPEECH_TIMEOUT_MS);
    }
  }

  private unarm(): void {
    this.disarm?.();
    this.disarm = null;
    this.disarmNoSpeech?.();
    this.disarmNoSpeech = null;
  }

  private freeze(): number {
    return this.elapsed();
  }

  pause(): void {
    if (this.vad) {
      if (this.snap.phase === "listening") this.cancel();
      return;
    }
    if (this.snap.phase !== "listening" || !this.rec) return;
    this.unarm();
    this.rec.pause();
    this.set({ phase: "paused", elapsedMs: this.freeze(), since: null });
  }

  resume(): void {
    if (this.snap.phase !== "paused" || !this.rec) return;
    this.rec.resume();
    this.set({ phase: "listening", since: this.deps.now() });
    this.arm();
  }

  stop(auto = false): void {
    if (this.snap.phase !== "listening" && this.snap.phase !== "paused") return;
    if (this.vad) {
      this.unarm();
      this.set({ phase: "stopping", elapsedMs: this.freeze(), since: null, autoStopped: auto });
      this.submitVad();
      return;
    }
    if (!this.rec) return;
    this.unarm();
    this.set({ phase: "stopping", elapsedMs: this.freeze(), since: null, autoStopped: auto });
    this.rec.stop();
  }

  private submitVad(): void {
    const vad = this.vad;
    if (!vad?.submit) {
      this.fail("no_speech", false);
      return;
    }
    const token = this.vadToken;
    let res: boolean | Promise<boolean>;
    try {
      res = vad.submit();
    } catch {
      if (this.phase() === "stopping" && this.vadToken === token) this.fail("no_speech", false);
      return;
    }
    if (typeof res === "boolean") {
      if (!res && this.phase() === "stopping" && this.vadToken === token) {
        this.fail("no_speech", false);
      }
      return;
    }
    void res.then(
      (ok) => {
        if (!ok && this.phase() === "stopping" && this.vadToken === token && this.live()) {
          this.fail("no_speech", false);
        }
      },
      () => {
        if (this.phase() === "stopping" && this.vadToken === token && this.live()) {
          this.fail("no_speech", false);
        }
      },
    );
  }

  private collect(data: Blob): void {
    if (data.size === 0) return;
    this.chunks.push(data);
    this.bytes += data.size;
    if (this.bytes > MAX_AUDIO_BYTES) this.fail("too_large", false);
  }

  private finish(): void {
    if (this.snap.phase !== "stopping" || !this.rec) return;
    const type = this.rec.mimeType || this.chunks[0]?.type || "";
    const clip = new Blob(this.chunks, { type });
    this.release();
    if (!type || clip.size === 0) return this.fail("recorder", false);
    this.clip = clip;
    void this.upload();
  }

  retry(): void {
    if (this.snap.phase === "error" && this.clip && this.live()) void this.upload();
  }

  private async upload(): Promise<void> {
    const clip = this.clip;
    if (!clip) return;
    const grant = this.grantAtStart;
    // Consent withdrawn since capture started: report cancelled, never reroute the clip to local.
    const withdrawn = () => grant !== null && this.cloud() !== grant;
    if (withdrawn()) return this.cancel();
    const ctl = new AbortController();
    this.ctl = ctl;
    this.set({ phase: "transcribing", failure: null, canRetry: false });
    const applies = () => this.ctl === ctl && !ctl.signal.aborted && this.live() && this.snap.phase === "transcribing";
    const form = new FormData();
    const essence = clip.type.split(";")[0].trim().toLowerCase();
    form.set("audio", clip, `${this.mode.purpose}.${EXTENSIONS[essence] ?? "audio"}`);
    const cloud = grant !== null;
    form.set(
      "metadata",
      JSON.stringify({
        purpose: this.mode.purpose,
        sessionId: this.deps.uuid(),
        localeHint: this.locale,
        processing: cloud ? "cloud" : "local",
        participantAttestation: this.snap.attested,
        externalProcessingConsent: cloud,
      }),
    );
    let status: number;
    let body: unknown;
    try {
      const r = await this.deps.fetch(apiUrl("/api/transcribe"), { method: "POST", body: form, signal: AbortSignal.any([this.session.signal, ctl.signal]) });
      status = r.status;
      body = await r.json().catch(() => null);
    } catch {
      if (!applies()) return;
      return withdrawn() ? this.cancel() : this.fail("unavailable", true);
    }
    if (!applies()) return;
    if (withdrawn()) return this.cancel();
    this.ctl = null;
    if (status === 200) {
      const ok = TranscribeResponse.safeParse(body);
      // Cloud requested may fall back to local; local requested must be local.
      const accepted: string[] = cloud ? ["cloud", "local"] : ["local"];
      if (!ok.success || !accepted.includes(ok.data.source)) return this.fail("invalid_reply", true);
      if (ok.data.segments.length === 0) return this.fail("no_speech", false);
      this.clip = null;
      this.set({ phase: "done", result: ok.data });
      return;
    }
    const env = ErrorEnvelope.safeParse(body);
    if (!env.success) return this.fail("unavailable", true);
    this.fail(codeFailure(env.data.error.code), env.data.error.retryable);
  }

  private fail(failure: Failure, retryable: boolean): void {
    this.unarm();
    this.ctl?.abort();
    this.ctl = null;
    this.release();
    if (!retryable) this.clip = null;
    const elapsedMs = this.snap.since === null ? this.snap.elapsedMs : this.freeze();
    this.set({ phase: "error", failure, canRetry: retryable && this.clip !== null, since: null, elapsedMs });
  }

  private release(): void {
    this.vadToken++;
    this.speechHeard = false;
    const vad = this.vad;
    this.vad = null;
    if (vad) {
      void Promise.resolve(vad.destroy()).catch(() => {});
    }
    const rec = this.rec;
    this.rec = null;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      rec.onerror = null;
      if (rec.state !== "inactive") {
        try {
          rec.stop();
        } catch {
          // Already stopped by the browser.
        }
      }
    }
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
    this.chunks = [];
    this.bytes = 0;
  }

  // Discards audio and any pending transcription. A late response is ignored.
  cancel(): void {
    const wasActive = ACTIVE.includes(this.snap.phase) || this.snap.phase === "attesting" || this.snap.phase === "error";
    this.unarm();
    this.ctl?.abort();
    this.ctl = null;
    this.release();
    this.clip = null;
    if (wasActive) this.set({ phase: "cancelled", since: null, canRetry: false, attested: false });
  }

  // Back to the start after the transcript was opened or the user dismissed a message.
  reset(): void {
    this.cancel();
    this.snap = { ...INITIAL };
    this.set({});
  }
}

// Page lifecycle: leaving the page or unmounting discards the capture; hiding the tab pauses it.
export function attachLifecycle(rec: ConsultationRecorder, win: EventTarget, doc: EventTarget & { visibilityState: string }): () => void {
  const onHide = () => rec.cancel();
  const onVisibility = () => {
    if (doc.visibilityState === "hidden") rec.pause();
  };
  win.addEventListener("pagehide", onHide);
  doc.addEventListener("visibilitychange", onVisibility);
  return () => {
    win.removeEventListener("pagehide", onHide);
    doc.removeEventListener("visibilitychange", onVisibility);
    rec.cancel();
  };
}

export function browserDeps(): Deps | null {
  if (typeof window === "undefined" || !window.isSecureContext) return null;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return null;
  const hasVad = typeof AudioWorklet !== "undefined" && typeof WebAssembly !== "undefined";
  return {
    getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
    createRecorder: (stream) => {
      const mimeType = PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      return new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    },
    ...(hasVad ? { createVad } : {}),
    fetch: (input, init) => fetch(input, init),
    now: () => performance.now(),
    setTimer: (fn, ms) => {
      const id = window.setTimeout(fn, ms);
      return () => window.clearTimeout(id);
    },
    uuid: () => crypto.randomUUID(),
  };
}

// The transcript opens as an editable draft in the profile's language. Speakers stay unknown.
export function draftFromTranscript(t: Transcript, profileId: string, locale: LocaleCode): NewDraft | null {
  const segments = t.segments.map((s) => ({ ...s, text: cleanText(s.text) })).filter((s) => s.text.length > 0);
  if (segments.length === 0 || segments.length > MAX_SEGMENTS) return null;
  return { profileId, source: t.source === "cloud" ? "cloud" : "local", fixtureId: null, locale, segments };
}
