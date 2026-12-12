import type { LocalWord } from "@/lib/platform/speech";
import { MAX_SEGMENT_CHARS } from "./model";
import { cleanText } from "./segments";

export const WINDOW_MS = 30_000;
export const OVERLAP_MS = 2_000;

export type RecWindow = { index: number; startMs: number; endMs: number };

export type WindowResult = {
  window: RecWindow;
  words: LocalWord[];
  uncertain: boolean;
  failed: boolean;
};

export type AbsWord = {
  text: string;
  startMs: number;
  endMs: number;
  uncertain: boolean;
};

export type Unheard = { startMs: number; endMs: number };

export type LongSegment = {
  text: string;
  startMs: number;
  endMs: number;
  uncertain: boolean;
};

const DEFAULT_PAUSE_MS = 1_500;
const DEFAULT_MAX_MS = 60_000;

function codePointLength(s: string): number {
  return [...s].length;
}

function overlapCut(left: RecWindow, right: RecWindow): number {
  return (right.startMs + left.endMs) / 2;
}

/** Plan overlapping recognition windows covering [0, durationMs]. */
export function planWindows(
  durationMs: number,
  windowMs: number = WINDOW_MS,
  overlapMs: number = OVERLAP_MS,
): RecWindow[] {
  if (
    !Number.isFinite(windowMs) ||
    !Number.isFinite(overlapMs) ||
    windowMs <= 0 ||
    overlapMs < 0 ||
    overlapMs >= windowMs
  ) {
    throw new RangeError("Invalid windowMs or overlapMs: require windowMs > 0, 0 <= overlapMs < windowMs.");
  }
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return [];
  }

  const step = windowMs - overlapMs;
  const windows: RecWindow[] = [];
  for (let index = 0, startMs = 0; ; index++, startMs += step) {
    const endMs = Math.min(startMs + windowMs, durationMs);
    windows.push({ index, startMs, endMs });
    if (endMs >= durationMs) {
      break;
    }
  }
  return windows;
}

/** Reconcile overlapping window results into absolute-time words and unheard spans. */
export function reconcile(results: WindowResult[]): { words: AbsWord[]; unheard: Unheard[] } {
  if (results.length === 0) {
    return { words: [], unheard: [] };
  }

  const sorted = [...results].sort((a, b) => a.window.index - b.window.index);
  const words: AbsWord[] = [];
  const unheard: Unheard[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const res = sorted[i];
    const leftCut = i === 0 ? undefined : overlapCut(sorted[i - 1].window, res.window);
    const rightCut = i === sorted.length - 1 ? undefined : overlapCut(res.window, sorted[i + 1].window);

    if (res.failed) {
      const startMs = leftCut === undefined ? res.window.startMs : Math.max(res.window.startMs, leftCut);
      const endMs = rightCut === undefined ? res.window.endMs : Math.min(res.window.endMs, rightCut);
      if (endMs > startMs) {
        unheard.push({ startMs, endMs });
      }
      continue;
    }

    for (const w of res.words) {
      const startMs = res.window.startMs + w.startMs;
      const endMs = res.window.startMs + w.endMs;
      const mid = (startMs + endMs) / 2;
      if ((leftCut === undefined || mid >= leftCut) && (rightCut === undefined || mid < rightCut)) {
        words.push({ text: w.text, startMs, endMs, uncertain: res.uncertain });
      }
    }
  }

  return { words, unheard };
}

function crossesBreak(prev: AbsWord, next: AbsWord, sortedBreaks: number[]): boolean {
  if (sortedBreaks.length === 0) {
    return false;
  }
  const prevMid = (prev.startMs + prev.endMs) / 2;
  const nextMid = (next.startMs + next.endMs) / 2;
  return sortedBreaks.some((b) => prevMid < b && nextMid >= b);
}

/** Group absolute-time words into bounded transcript segments without spanning timeline breaks. */
export function toSegments(
  words: AbsWord[],
  breaks: number[],
  opts?: { pauseMs?: number; maxMs?: number; maxChars?: number },
): LongSegment[] {
  if (words.length === 0) {
    return [];
  }

  const pauseMs = opts?.pauseMs ?? DEFAULT_PAUSE_MS;
  const maxMs = opts?.maxMs ?? DEFAULT_MAX_MS;
  const maxChars = opts?.maxChars ?? MAX_SEGMENT_CHARS;
  const sortedBreaks = [...breaks].sort((a, b) => a - b);

  const segments: LongSegment[] = [];
  let segWords: AbsWord[] = [];
  let segTexts: string[] = [];
  let segChars = 0;

  const flush = () => {
    if (segWords.length === 0) {
      return;
    }
    const text = cleanText(segTexts.join(" "));
    if (text.length > 0) {
      segments.push({
        text,
        startMs: segWords[0].startMs,
        endMs: segWords[segWords.length - 1].endMs,
        uncertain: segWords.some((w) => w.uncertain),
      });
    }
    segWords = [];
    segTexts = [];
    segChars = 0;
  };

  for (const w of words) {
    const cleaned = cleanText(w.text);
    if (cleaned.length === 0) {
      continue;
    }
    const wordChars = codePointLength(cleaned);

    if (segWords.length > 0) {
      const prev = segWords[segWords.length - 1];
      const pauseExceeded = w.startMs - prev.endMs >= pauseMs;
      const breakCrossed = crossesBreak(prev, w, sortedBreaks);
      const durationExceeded = w.endMs - segWords[0].startMs > maxMs;
      const charsExceeded = segChars + 1 + wordChars > maxChars;

      if (pauseExceeded || breakCrossed || durationExceeded || charsExceeded) {
        flush();
      }
    }

    segWords.push(w);
    segTexts.push(cleaned);
    segChars = segTexts.length === 1 ? wordChars : segChars + 1 + wordChars;
  }

  flush();
  return segments;
}
