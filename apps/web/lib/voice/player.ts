// Client-side speech playback for Ayu. Never auto-plays: `speak` is called
// from a user action. Each call supersedes the previous one; stop(), a new
// speak(), or the session signal (profile switch) aborts the request and
// drops a late response instead of playing it. The session signal also stops
// audio that is already playing, so a profile switch silences it even if the
// owning component has not cleaned up yet (#26).
//
// Server speech is played per sentence chunk (F-VOX-3): chunk 1 is fetched
// and played, then chunk 2 is fetched while chunk 1 plays. Only one
// /api/speak request is ever in flight because the server synthesizes one
// request at a time and answers BUSY otherwise.
import { ErrorEnvelope } from "@sva/contracts";
import { apiUrl } from "@/lib/platform/api";
import { splitSentences } from "./sentences";

// Refuses oversized audio before it is buffered into a Blob.
const MAX_SPEECH_BYTES = 8 * 1024 * 1024;

export type PlayerState = "idle" | "loading" | "playing" | "blocked" | "error";
export type Voice = "prerendered" | "piper" | "espeak" | "sarvam" | "azure" | "device";

export const VOICE_LABEL: Record<Voice, string> = {
  prerendered: "Recorded voice",
  piper: "Local natural voice",
  espeak: "Basic local voice",
  sarvam: "Sarvam natural voice",
  azure: "Azure natural voice",
  device: "Device voice",
};

// `x-sva-voice` response header values. Anything else is reported as the
// basic voice so the label never claims a better voice than spoke.
export const VOICE_HEADERS: Record<string, Voice> = {
  piper: "piper",
  espeak: "espeak",
  sarvam: "sarvam",
  azure: "azure",
};
const headerVoice = (h: string | null): Voice => (h !== null && Object.hasOwn(VOICE_HEADERS, h) ? VOICE_HEADERS[h] : "espeak");

export type AudioLike = {
  src: string;
  onended: ((ev: Event) => void) | null;
  onerror: ((ev: Event | string) => void) | null;
  play(): Promise<void>;
  pause(): void;
};

export type PlayerDeps = {
  fetch: typeof fetch;
  createAudio: () => AudioLike;
  createUrl: (b: Blob) => string;
  revokeUrl: (u: string) => void;
  onState: (s: PlayerState, message?: string) => void;
  // Static pre-rendered audio for this exact text, if any; otherwise /api/speak.
  lookup?: (text: string, locale: string) => string | null;
  onVoice?: (v: Voice) => void;
  // Extra request headers for /api/speak (cloud consent and key). Empty unless cloud speech is active.
  speechHeaders?: () => Record<string, string>;
  preferDeviceVoice?: boolean;
  // Called as each chunk starts playing (index from 0).
  onChunk?: (index: number, total: number) => void;
  // The element now playing, for a level meter (#129); null when it ends, stops or the device voice speaks.
  onAudioElement?: (el: AudioLike | null) => void;
};

const FAILED = "Ayu could not speak just now. The text is shown above.";
const BLOCKED = "Your browser blocked playback. Press Play to hear Ayu.";
export const PARTIAL = "Ayu could not finish speaking. The text is shown above.";
const BUSY_RETRY_MS = 400;

type Fetched = { blob: Blob; voice: Voice } | { error: string; busy?: boolean };

type Queue = {
  token: number;
  key: string;
  cloud: boolean;
  chunks: string[];
  locale: string;
  headers: Record<string, string>;
  signal: AbortSignal;
  got: { blob: Blob; voice: Voice }[];
  index: number;
  next: Promise<Fetched> | null;
  started: boolean;
};

export class SpeechPlayer {
  private token = 0;
  private ctl: AbortController | null = null;
  private audio: AudioLike | null = null;
  private url: string | null = null;
  private cache: { key: string; blobs: Blob[]; voice: Voice[] } | null = null;
  private q: Queue | null = null;
  private blocked = false;
  private unlisten: (() => void) | null = null;
  private deviceStop: (() => void) | null = null;

  constructor(private readonly d: PlayerDeps) {}

  async speak(text: string, locale: string, sessionSignal?: AbortSignal): Promise<void> {
    this.stop();
    if (sessionSignal?.aborted) return;
    const token = ++this.token;
    if (sessionSignal) {
      const off = () => token === this.token && this.stop();
      sessionSignal.addEventListener("abort", off, { once: true });
      this.unlisten = () => sessionSignal.removeEventListener("abort", off);
    }
    const headers = this.d.speechHeaders?.() ?? {};
    const cloud = headers["X-Sva-External-Consent"] === "true";
    if (!cloud && this.d.preferDeviceVoice && this.playOnDevice(text, locale, token, () => {
      void this.playAudio(text, locale, token, headers, cloud, sessionSignal);
    })) return;
    await this.playAudio(text, locale, token, headers, cloud, sessionSignal);
  }

  private playOnDevice(text: string, locale: string, token: number, fallback: () => void): boolean {
    if (typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") return false;
    const engine = window.speechSynthesis;
    const language = locale.split("-")[0];
    const voices = engine.getVoices().filter((voice) => voice.localService && voice.lang.split("-")[0] === language);
    const voice = voices.find((item) => item.lang.toLowerCase() === locale.toLowerCase()) ?? voices[0];
    if (!voice) return false;
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = voice.lang;
    speech.voice = voice;
    const failed = () => {
      if (token !== this.token) return;
      this.deviceStop?.();
      this.deviceStop = null;
      fallback();
    };
    const timeout = setTimeout(failed, 3000);
    this.deviceStop = () => {
      clearTimeout(timeout);
      speech.onstart = null;
      speech.onend = null;
      speech.onerror = null;
      engine.cancel();
    };
    speech.onstart = () => {
      clearTimeout(timeout);
      if (token !== this.token) return;
      this.d.onVoice?.("device");
      this.d.onAudioElement?.(null);
      this.d.onState("playing");
    };
    speech.onend = () => {
      if (token !== this.token) return;
      clearTimeout(timeout);
      this.deviceStop = null;
      this.finish("idle");
    };
    speech.onerror = failed;
    this.d.onState("loading");
    try {
      engine.speak(speech);
    } catch {
      failed();
    }
    return true;
  }

  private async playAudio(text: string, locale: string, token: number, headers: Record<string, string>, cloud: boolean, sessionSignal?: AbortSignal): Promise<void> {
    const key = `${cloud ? "cloud" : "local"}\n${locale}\n${text}`;
    this.ctl = new AbortController();
    const signal = sessionSignal ? AbortSignal.any([this.ctl.signal, sessionSignal]) : this.ctl.signal;
    const hit = this.cache?.key === key ? this.cache : null;
    if (hit) {
      const got = hit.blobs.map((blob, i) => ({ blob, voice: hit.voice[i] }));
      this.q = { token, key, cloud, chunks: got.map(() => ""), locale, headers, signal, got, index: 0, next: null, started: false };
      this.playChunk(this.q);
      await this.start(token);
      return;
    }
    const live = () => token === this.token && !signal.aborted;
    this.d.onState("loading");
    const url = this.d.lookup?.(text, locale) ?? null;
    const pre = url ? await this.fetchPrerendered(url, signal).catch(() => null) : null;
    if (!live()) return;
    const split = splitSentences(text, locale);
    const chunks = pre || split.length === 0 ? [text] : split;
    const q: Queue = { token, key, cloud, chunks, locale, headers, signal, got: [], index: 0, next: null, started: false };
    if (pre) {
      q.got.push({ blob: pre, voice: "prerendered" });
    } else {
      const res = await this.fetchSpeech(chunks[0], locale, signal, headers);
      if (!live()) return;
      if ("error" in res) {
        this.d.onState("error", res.error);
        return;
      }
      q.got.push(res);
    }
    this.q = q;
    this.remember(q);
    this.playChunk(q);
    await this.start(token);
  }

  // Cache the whole utterance only once every chunk is in, and never a cloud
  // request that fell back to eSpeak (the next try may reach the cloud voice).
  private remember(q: Queue): void {
    if (q.got.length !== q.chunks.length) return;
    this.cache = q.cloud && q.got.some((g) => g.voice === "espeak") ? null : { key: q.key, blobs: q.got.map((g) => g.blob), voice: q.got.map((g) => g.voice) };
  }

  private playChunk(q: Queue): void {
    const { token, index } = q;
    const { blob, voice } = q.got[index];
    if (index === 0 || q.got[index - 1].voice !== voice) this.d.onVoice?.(voice);
    this.url = this.d.createUrl(blob);
    const audio = this.d.createAudio();
    this.audio = audio;
    audio.onended = () => {
      if (token === this.token) void this.advance(q);
    };
    audio.onerror = () => token === this.token && this.finish("error", index === 0 ? FAILED : PARTIAL);
    audio.src = this.url;
  }

  private async advance(q: Queue): Promise<void> {
    const { token } = q;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio = null;
      this.d.onAudioElement?.(null);
    }
    if (this.url) {
      this.d.revokeUrl(this.url);
      this.url = null;
    }
    if (q.index + 1 >= q.chunks.length) {
      this.finish("idle");
      return;
    }
    if (q.got.length <= q.index + 1) {
      const res = await (q.next ?? this.fetchChunk(q, q.index + 1));
      if (token !== this.token) return;
      if ("error" in res) {
        this.finish("error", PARTIAL);
        return;
      }
    }
    q.index++;
    this.playChunk(q);
    await this.start(token);
  }

  // Fetch one chunk ahead, only after the previous fetch finished.
  private prefetch(q: Queue): void {
    const i = q.index + 1;
    if (q.next || i >= q.chunks.length || q.got.length > i) return;
    q.next = this.fetchChunk(q, i);
  }

  private async fetchChunk(q: Queue, i: number): Promise<Fetched> {
    let res = await this.fetchSpeech(q.chunks[i], q.locale, q.signal, q.headers);
    if ("error" in res && res.busy && q.token === this.token && !q.signal.aborted) {
      await waitAbortable(BUSY_RETRY_MS, q.signal);
      if (q.token !== this.token || q.signal.aborted) return { error: PARTIAL };
      res = await this.fetchSpeech(q.chunks[i], q.locale, q.signal, q.headers);
    }
    if (q.token !== this.token) return res;
    if ("error" in res) return res;
    q.next = null;
    q.got.push(res);
    this.remember(q);
    this.prefetchAfter(q);
    return res;
  }

  // A chunk arriving while the one before is still playing does not trigger
  // another fetch; the next prefetch starts when that chunk starts playing.
  private prefetchAfter(q: Queue): void {
    if (q.started && q.got.length === q.index + 1) this.prefetch(q);
  }

  private async fetchPrerendered(url: string, signal: AbortSignal): Promise<Blob | null> {
    const r = await this.d.fetch(url, { signal });
    if (!r.ok || !(r.headers.get("content-type") ?? "").startsWith("audio/")) return null;
    return r.blob();
  }

  private async fetchSpeech(text: string, locale: string, signal: AbortSignal, headers: Record<string, string>): Promise<Fetched> {
    try {
      const r = await this.d.fetch(apiUrl("/api/speak"), {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify({ text, locale }),
        signal,
      });
      if (r.ok && (r.headers.get("content-type") ?? "").split(";")[0].trim() === "audio/wav") {
        if (Number(r.headers.get("content-length") ?? "0") > MAX_SPEECH_BYTES) return { error: FAILED };
        const blob = await r.blob();
        if (blob.size > MAX_SPEECH_BYTES) return { error: FAILED };
        return { blob, voice: headerVoice(r.headers.get("x-sva-voice")) };
      }
      const env = ErrorEnvelope.safeParse(await r.json().catch(() => null));
      return env.success ? { error: env.data.error.message, busy: env.data.error.code === "BUSY" } : { error: FAILED };
    } catch {
      return { error: FAILED };
    }
  }

  // Retry after the browser blocked playback; must run inside a user gesture.
  async resume(): Promise<void> {
    if (this.audio) await this.start(this.token);
  }

  private async start(token: number): Promise<void> {
    const audio = this.audio;
    if (!audio) return;
    try {
      await audio.play();
      if (token !== this.token) return;
      this.d.onAudioElement?.(audio);
      const emitPlaying = this.blocked;
      this.blocked = false;
      const q = this.q;
      if (q && q.token === token) {
        // Report "playing" once per utterance (and after a blocked resume), not per chunk.
        const first = !q.started || q.index === 0 || emitPlaying;
        q.started = true;
        if (first) this.d.onState("playing");
        this.d.onChunk?.(q.index, q.chunks.length);
        this.prefetch(q);
      } else {
        this.d.onState("playing");
      }
    } catch (e) {
      if (token !== this.token) return;
      if (e instanceof DOMException && e.name === "NotAllowedError") {
        this.blocked = true;
        this.d.onState("blocked", BLOCKED);
      } else {
        const msg = this.q && this.q.token === token && this.q.index > 0 ? PARTIAL : FAILED;
        this.finish("error", msg);
      }
    }
  }

  private finish(s: PlayerState, message?: string): void {
    this.release();
    this.d.onState(s, message);
  }

  private release(): void {
    this.blocked = false;
    this.deviceStop?.();
    this.deviceStop = null;
    this.unlisten?.();
    this.unlisten = null;
    this.ctl?.abort();
    this.ctl = null;
    this.q = null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
      this.audio = null;
      this.d.onAudioElement?.(null);
    }
    if (this.url) {
      this.d.revokeUrl(this.url);
      this.url = null;
    }
  }

  stop(): void {
    this.token++;
    const active = this.audio !== null || this.ctl !== null || this.deviceStop !== null;
    this.release();
    if (active) this.d.onState("idle");
  }
}

function waitAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(id);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const id = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
  });
}
