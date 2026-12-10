// Client-side Silero VAD v5 wrapper (#121). All assets (ONNX model, worklet,
// and ORT WASM files) are served same-origin from /vad/ with single-threaded
// WASM so no Cross-Origin-Isolation headers or external CDNs are required.

export const DEFAULT_END_SILENCE_MS = 900;
export const MIN_SPEECH_MS = 250;
export const NO_SPEECH_TIMEOUT_MS = 8000;

const SAMPLE_RATE = 16000;
const PRE_SPEECH_PAD_MS = 300;
const DEFAULT_POSITIVE_THRESHOLD = 0.5;
const VAD_ASSET_PATH = "/vad/";

export type VadOptions = {
  stream: MediaStream;
  onSpeechStart: () => void;
  onUtterance: (wav: Blob, durationMs: number) => void;
  onMisfire?: () => void;
  endSilenceMs?: number;
  minSpeechMs?: number;
  positiveSpeechThreshold?: number;
};

export type VadHandle = {
  destroy: () => Promise<void> | void;
  submit?: () => Promise<boolean> | boolean;
};

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}

/** Encode mono 16 kHz Float32 samples into a 16-bit PCM RIFF/WAVE Blob. */
export function encodeWav16k(samples: Float32Array): Blob {
  const dataBytes = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  for (let i = 0; i < samples.length; i++) {
    const raw = samples[i];
    const clamped = Number.isFinite(raw) ? Math.max(-1, Math.min(1, raw)) : 0;
    const pcm = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, pcm)), true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Start a single-turn Silero VAD v5 detector over the caller's MediaStream.
 * The caller owns `opts.stream`; `destroy()` tears down the audio graph and
 * model without stopping the caller's stream tracks.
 */
export async function createVad(opts: VadOptions): Promise<VadHandle> {
  const { MicVAD } = await import("@ricky0123/vad-web");
  const positiveThreshold = opts.positiveSpeechThreshold ?? DEFAULT_POSITIVE_THRESHOLD;
  const negativeThreshold = Math.max(0, positiveThreshold - 0.15);

  let destroyed = false;
  let submitted = false;

  const vad = await MicVAD.new({
    model: "v5",
    baseAssetPath: VAD_ASSET_PATH,
    onnxWASMBasePath: VAD_ASSET_PATH,
    getStream: async () => opts.stream,
    // MicVAD's default pauseStream stops tracks; keep stream ownership in the caller.
    pauseStream: async () => {},
    resumeStream: async () => opts.stream,
    startOnLoad: true,
    submitUserSpeechOnPause: false,
    redemptionMs: opts.endSilenceMs ?? DEFAULT_END_SILENCE_MS,
    preSpeechPadMs: PRE_SPEECH_PAD_MS,
    minSpeechMs: opts.minSpeechMs ?? MIN_SPEECH_MS,
    positiveSpeechThreshold: positiveThreshold,
    negativeSpeechThreshold: negativeThreshold,
    ortConfig: (ort) => {
      ort.env.logLevel = "error";
      ort.env.wasm.numThreads = 1;
    },
    onSpeechStart: () => {
      if (!destroyed) opts.onSpeechStart();
    },
    onSpeechEnd: (audio) => {
      if (destroyed) return;
      submitted = true;
      const durationMs = Math.round((audio.length / SAMPLE_RATE) * 1000);
      opts.onUtterance(encodeWav16k(audio), durationMs);
    },
    onVADMisfire: () => {
      if (!destroyed) opts.onMisfire?.();
    },
  });

  const destroy = async (): Promise<void> => {
    if (destroyed) return;
    destroyed = true;
    try {
      await vad.destroy();
    } catch {
      // Ignore teardown errors if the context or worklet already closed.
    }
  };

  const submit = async (): Promise<boolean> => {
    if (destroyed) return false;
    submitted = false;
    vad.setOptions({ submitUserSpeechOnPause: true });
    try {
      await vad.pause();
    } catch {
      return false;
    }
    return submitted;
  };

  return { destroy, submit };
}
