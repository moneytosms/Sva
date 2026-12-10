// Barge-in (#122): while Ayu speaks, a high-threshold VAD listens on an already-permitted mic.
// Detect only. The interrupting audio is never kept, sent or transcribed; the user repeats the question.
import { createVad, type VadHandle, type VadOptions } from "./vad";

export const BARGE_THRESHOLD = 0.8;
export const BARGE_MIN_SPEECH_MS = 400;
// A fire this soon after arming is more likely Ayu's own voice than the user.
export const SELF_TRIGGER_WINDOW_MS = 600;

export type BargeInOptions = {
  getStream: () => Promise<MediaStream | null>;
  onBargeIn: () => void;
  onSelfTrigger: () => void;
  now: () => number;
  createVad?: (opts: VadOptions) => Promise<VadHandle>;
  setTimer?: (fn: () => void, ms: number) => () => void;
};

export type BargeInHandle = {
  arm: () => Promise<void>;
  disarm: () => void;
};

export function createBargeIn(opts: BargeInOptions): BargeInHandle {
  const makeVad = opts.createVad ?? createVad;
  const setTimer =
    opts.setTimer ??
    ((fn, ms) => {
      const id = setTimeout(fn, ms);
      return () => clearTimeout(id);
    });
  let token = 0;
  let active = false;
  let stream: MediaStream | null = null;
  let vad: VadHandle | null = null;
  let cancelTimer: (() => void) | null = null;
  let earlyFires = 0;

  const release = () => {
    token++;
    active = false;
    cancelTimer?.();
    cancelTimer = null;
    const v = vad;
    vad = null;
    if (v) void Promise.resolve(v.destroy()).catch(() => {});
    for (const t of stream?.getTracks() ?? []) t.stop();
    stream = null;
  };

  const arm = async (): Promise<void> => {
    if (active) return;
    active = true;
    const mine = ++token;
    const armedAt = opts.now();
    const fire = () => {
      cancelTimer = null;
      const early = opts.now() - armedAt < SELF_TRIGGER_WINDOW_MS;
      earlyFires = early ? earlyFires + 1 : 0;
      release();
      if (earlyFires >= 2) opts.onSelfTrigger();
      else opts.onBargeIn();
    };
    let s: MediaStream | null = null;
    try {
      s = await opts.getStream();
    } catch {
      s = null;
    }
    if (token !== mine) {
      for (const t of s?.getTracks() ?? []) t.stop();
      return;
    }
    if (!s) {
      active = false;
      return;
    }
    stream = s;
    try {
      const v = await makeVad({
        stream: s,
        positiveSpeechThreshold: BARGE_THRESHOLD,
        minSpeechMs: BARGE_MIN_SPEECH_MS,
        // Fire once speech has lasted long enough; do not wait for the speaker to finish.
        onSpeechStart: () => {
          if (token !== mine) return;
          cancelTimer?.();
          cancelTimer = setTimer(() => token === mine && fire(), BARGE_MIN_SPEECH_MS);
        },
        onMisfire: () => {
          if (token !== mine) return;
          cancelTimer?.();
          cancelTimer = null;
        },
        // Audio is dropped on purpose.
        onUtterance: () => {},
      });
      if (token !== mine) {
        void Promise.resolve(v.destroy()).catch(() => {});
        return;
      }
      vad = v;
    } catch {
      if (token === mine) release();
    }
  };

  return { arm, disarm: release };
}

// Opens the mic only when permission was already granted, so no prompt ever appears mid-answer.
export async function getGrantedMicStream(): Promise<MediaStream | null> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return null;
  try {
    const status = await navigator.permissions?.query({ name: "microphone" as PermissionName });
    if (status?.state !== "granted") return null;
    return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  } catch {
    return null;
  }
}
