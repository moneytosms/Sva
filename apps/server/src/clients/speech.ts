import { ErrorEnvelope, IntentRequest, IntentResponse, TranscribeMetadata, TranscribeResponse } from "@sva/contracts";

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
