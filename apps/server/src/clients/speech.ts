import { execFile } from "node:child_process";
import { SpeakRequest, ErrorEnvelope, IntentRequest, IntentResponse, TranscribeMetadata, TranscribeResponse } from "@sva/contracts";

export type SpeechLocale = "en-IN" | "ml-IN" | "hi-IN";
export const VOICE_MAX_BYTES = 1024 * 1024;
export const VOICE_MAX_SECONDS = 30;
export const SPEECH_TIMEOUT_MS = 20_000;

export class SpeechUnavailable extends Error {
  constructor(readonly reason: "length" | "unsupported" | "busy" | "unavailable") {
    super(reason);
    this.name = "SpeechUnavailable";
  }
}

type Transport = typeof fetch;

// Telegram voice notes require Opus rather than the processor's WAV. No shell,
// temporary files, network input or processor-provided command arguments.
const WAV_MAX_BYTES = 8 * 1024 * 1024;
async function voiceNote(response: Response): Promise<Uint8Array> {
  const invalid = () => new SpeechUnavailable("unavailable");
  if (!response.ok || !response.body || !["piper", "espeak"].includes(response.headers.get("X-Sva-Voice") ?? "")
    || response.headers.get("content-type")?.split(";")[0] !== "audio/wav"
    || Number(response.headers.get("content-length")) > WAV_MAX_BYTES) {
    await response.body?.cancel().catch(() => {});
    throw invalid();
  }
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > WAV_MAX_BYTES) throw invalid();
      parts.push(chunk.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const wav = Buffer.concat(parts, bytes);
  if (wav.length < 44 || wav.toString("ascii", 0, 4) !== "RIFF" || wav.toString("ascii", 8, 12) !== "WAVE") throw invalid();
  return new Promise((resolve, reject) => {
    const child = execFile("/usr/bin/ffmpeg", [
      "-nostdin", "-v", "quiet", "-protocol_whitelist", "pipe", "-f", "wav", "-i", "pipe:0",
      "-map", "0:a:0", "-map_metadata", "-1", "-ac", "1", "-ar", "24000",
      "-c:a", "libopus", "-b:a", "24k", "-f", "ogg", "pipe:1",
    ], { encoding: "buffer", timeout: 8000, killSignal: "SIGKILL", maxBuffer: VOICE_MAX_BYTES }, (error, data) => {
      if (error || data.toString("ascii", 0, 4) !== "OggS" || !data.includes("OpusHead")) reject(invalid());
      else resolve(data);
    });
    child.stdin?.on("error", () => reject(invalid()));
    child.stdin?.end(wav);
  });
}

export function createSpeechClient(origin: string, request: Transport = fetch) {
  async function post(path: "/v1/transcribe" | "/v1/intent", body: FormData | string, json = false): Promise<unknown> {
    try {
      const response = await request(new URL(path, origin), {
        method: "POST", body, redirect: "error", signal: AbortSignal.timeout(SPEECH_TIMEOUT_MS),
        headers: json ? { "content-type": "application/json" } : undefined,
      });
      const payload: unknown = await response.json();
      if (response.ok) return payload;
      const envelope = ErrorEnvelope.safeParse(payload);
      const code = envelope.success ? envelope.data.error.code : "";
      if (response.status === 413 || code === "AUDIO_TOO_LONG") throw new SpeechUnavailable("length");
      if (response.status === 415 || response.status === 422) throw new SpeechUnavailable("unsupported");
      if (response.status === 429 || code === "BUSY") throw new SpeechUnavailable("busy");
      throw new SpeechUnavailable("unavailable");
    } catch (error) {
      if (error instanceof SpeechUnavailable) throw error;
      throw new SpeechUnavailable("unavailable");
    }
  }

  return {
    async speak(text: string, locale: SpeechLocale): Promise<Uint8Array> {
      try {
        const body = JSON.stringify(SpeakRequest.parse({ text, locale }));
        const response = await request(new URL("/v1/speak", origin), {
          method: "POST", body, redirect: "error", signal: AbortSignal.timeout(SPEECH_TIMEOUT_MS),
          headers: { "content-type": "application/json" },
        });
        return await voiceNote(response);
      } catch {
        throw new SpeechUnavailable("unavailable");
      }
    },
    async transcribe(audio: Uint8Array, mime: string, locale: SpeechLocale | null): Promise<string> {
      if (audio.byteLength > VOICE_MAX_BYTES) throw new SpeechUnavailable("length");
      if (mime !== "audio/ogg" || audio.byteLength === 0) throw new SpeechUnavailable("unsupported");
      const form = new FormData();
      form.set("audio", new Blob([new Uint8Array(audio)], { type: mime }), "command.ogg");
      const metadata = TranscribeMetadata.parse({
        purpose: "command", sessionId: crypto.randomUUID(), localeHint: locale, processing: "local",
        participantAttestation: false, externalProcessingConsent: false,
      });
      form.set("metadata", JSON.stringify(metadata));
      const result = TranscribeResponse.safeParse(await post("/v1/transcribe", form));
      if (!result.success || result.data.source !== "local") throw new SpeechUnavailable("unavailable");
      if (result.data.durationMs !== null && result.data.durationMs > VOICE_MAX_SECONDS * 1000) throw new SpeechUnavailable("length");
      return result.data.segments.map((segment) => segment.text).join(" ").trim();
    },
    async classify(utterance: string, locale: SpeechLocale): Promise<{ intent: string }> {
      const body = IntentRequest.parse({ sessionId: crypto.randomUUID(), locale, utterance, pending: null, allowed: [] });
      const result = IntentResponse.safeParse(await post("/v1/intent", JSON.stringify(body), true));
      if (!result.success) throw new SpeechUnavailable("unavailable");
      return { intent: result.data.result.intent };
    },
  };
}
