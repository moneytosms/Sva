import { ErrorEnvelope, TranscribeResponse, type TranscriptSegment } from "@sva/contracts";
import type { VisitRecording } from "@/lib/db/visitAudio";
import { apiUrl } from "@/lib/platform/api";
import { currentMode } from "@/lib/processing/mode";
import { encodeWav16k } from "@/lib/voice/vad";
import { MAX_SEGMENTS } from "./model";

const SAMPLE_RATE = 16_000;
// Leave headroom under the speech endpoint's duration and byte limits.
const WINDOW_SAMPLES = 90 * SAMPLE_RATE;

export class ServerVisitError extends Error {
  constructor(readonly code: "deviceOnly" | "empty" | "tooLong" | "failed") {
    super(code);
  }
}

async function decodeMono(clip: Blob): Promise<Float32Array> {
  const context = new AudioContext();
  try {
    const input = await context.decodeAudioData(await clip.arrayBuffer());
    const frames = Math.max(1, Math.ceil(input.duration * SAMPLE_RATE));
    const render = new OfflineAudioContext(1, frames, SAMPLE_RATE);
    const source = render.createBufferSource();
    source.buffer = input;
    source.connect(render.destination);
    source.start();
    return (await render.startRendering()).getChannelData(0);
  } finally {
    await context.close();
  }
}

type Options = {
  recording: Pick<VisitRecording, "locale" | "parts">;
  signal: AbortSignal;
  readPart: (part: number) => Promise<Blob>;
  onProgress?: (done: number, total: number) => void;
  decode?: typeof decodeMono;
  fetcher?: typeof fetch;
  isConnected?: () => boolean;
  endpoint?: () => string;
};

export async function transcribeVisitOnServer({
  recording, signal, readPart, onProgress, decode = decodeMono, fetcher = fetch,
  isConnected = () => currentMode() === "connected", endpoint = () => apiUrl("/api/transcribe"),
}: Options): Promise<TranscriptSegment[]> {
  const check = () => {
    signal.throwIfAborted();
    if (!isConnected()) throw new ServerVisitError("deviceOnly");
  };
  check();
  const parts = recording.parts.filter((part) => part.bytes > 0);
  const transcript: TranscriptSegment[] = [];
  for (const [index, part] of parts.entries()) {
    check();
    const audio = await readPart(part.part);
    check();
    const samples = await decode(audio);
    check();
    if (!samples.length) throw new ServerVisitError("failed");
    for (let start = 0; start < samples.length; start += WINDOW_SAMPLES) {
      check();
      const clip = samples.subarray(start, start + WINDOW_SAMPLES);
      const form = new FormData();
      form.set("audio", encodeWav16k(clip), "consultation.wav");
      form.set("metadata", JSON.stringify({
        purpose: "consultation", sessionId: crypto.randomUUID(), localeHint: recording.locale,
        processing: "local", participantAttestation: true, externalProcessingConsent: false,
      }));
      const response = await fetcher(endpoint(), { method: "POST", body: form, signal });
      const body: unknown = await response.json().catch(() => null);
      check();
      if (!response.ok) {
        const error = ErrorEnvelope.safeParse(body);
        if (error.success && error.data.error.code === "NO_SPEECH") continue;
        throw new ServerVisitError("failed");
      }
      const decoded = TranscribeResponse.safeParse(body);
      if (!decoded.success || decoded.data.source !== "local") throw new ServerVisitError("failed");
      const offset = part.offsetMs + Math.round(start * 1000 / SAMPLE_RATE);
      const duration = Math.round(clip.length * 1000 / SAMPLE_RATE);
      for (const line of decoded.data.segments) {
        transcript.push({
          ...line, id: crypto.randomUUID(),
          startMs: line.startMs === null ? null : offset + Math.min(duration, line.startMs),
          endMs: line.endMs === null ? null : offset + Math.min(duration, line.endMs),
        });
      }
      if (transcript.length > MAX_SEGMENTS) throw new ServerVisitError("tooLong");
    }
    onProgress?.(index + 1, parts.length);
  }
  if (!transcript.length) throw new ServerVisitError("empty");
  return transcript;
}
