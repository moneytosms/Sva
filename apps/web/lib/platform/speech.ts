import type { LocaleCode } from "@/lib/db/profiles";

// One interface for on-device speech on every platform. Native engines (speech.native.ts) and the
// web engine (speech.web.ts) implement it; callers never import an engine directly. Keep this file
// free of Capacitor imports so it stays in the web bundle.

export type SpeechKind = "stt" | "tts";
export type SpeechReadiness =
  | { state: "ready"; engine: string; version: string }
  | { state: "missing"; reason: "not_installed" | "asset_missing" | "corrupt" | "unsupported_device" }
  | { state: "error"; reason: string };

export type Pcm16k = Int16Array; // mono, 16 kHz, signed 16-bit

export type LocalWord = { text: string; startMs: number; endMs: number };
export type LocalTranscript = { text: string; words: LocalWord[]; locale: LocaleCode; uncertain: boolean };

export interface LocalSpeech {
  readonly processingPlace: "device";
  readiness(locale: LocaleCode, kind: SpeechKind): Promise<SpeechReadiness>;
  transcribe(pcm: Pcm16k, locale: LocaleCode, signal: AbortSignal): Promise<LocalTranscript>;
  synthesize(text: string, locale: LocaleCode, signal: AbortSignal): Promise<Blob>; // audio/wav
}

export class SpeechUnavailable extends Error {
  constructor(readonly readiness: Exclude<SpeechReadiness, { state: "ready" }>) {
    super("On-device speech is not available.");
    this.name = "SpeechUnavailable";
  }
}

// Longer audio is split by the caller; one call never holds more than 30 s.
export const MAX_UTTERANCE_SAMPLES = 16_000 * 30;

export function assertUtterance(pcm: Pcm16k): void {
  if (pcm.length === 0) throw new RangeError("Utterance is empty.");
  if (pcm.length > MAX_UTTERANCE_SAMPLES) throw new RangeError("Utterance is longer than 30 s.");
}

const DEFAULT_READINESS: SpeechReadiness = { state: "ready", engine: "fake", version: "0" };

function abortError(): DOMException {
  return new DOMException("Aborted", "AbortError");
}

// An exhausted script stays pending until the signal aborts, so tests can exercise cancellation
// without scripting a slot for it.
function pendingUntilAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(abortError()), { once: true });
  });
}

// 44-byte WAV header, mono 16 kHz 16-bit, zero samples: silence that plays and parses.
function silentWav(): Blob {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  ascii(0, "RIFF");
  view.setUint32(4, 36, true);
  ascii(8, "WAVE");
  ascii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 16_000, true);
  view.setUint32(28, 32_000, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  ascii(36, "data");
  view.setUint32(40, 0, true);
  return new Blob([buffer], { type: "audio/wav" });
}

export function createFakeSpeech(script: {
  transcripts?: LocalTranscript[];
  readiness?: SpeechReadiness;
}): LocalSpeech & { calls: { method: "transcribe" | "synthesize"; locale: LocaleCode }[] } {
  const queue = [...(script.transcripts ?? [])];
  const calls: { method: "transcribe" | "synthesize"; locale: LocaleCode }[] = [];
  return {
    processingPlace: "device",
    calls,
    async readiness() {
      return script.readiness ?? DEFAULT_READINESS;
    },
    async transcribe(pcm, locale, signal) {
      calls.push({ method: "transcribe", locale });
      assertUtterance(pcm);
      if (signal.aborted) throw abortError();
      const next = queue.shift();
      if (next === undefined) return pendingUntilAborted(signal);
      return next;
    },
    async synthesize(_text, locale, signal) {
      calls.push({ method: "synthesize", locale });
      if (signal.aborted) throw abortError();
      return silentWav();
    },
  };
}
