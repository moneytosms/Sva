import { apiUrl } from "@/lib/platform/api";
import { pendingProcessingMode } from "@/lib/processing/mode";
import type { ReminderEntry } from "./reminderSchedule";

export type TestReminderResult = { occurrenceId: string; at: string };
type Scheduler = (seconds: number) => Promise<TestReminderResult>;
let scheduler: Scheduler | null = null;

// The mounted reminder service supplies the active profile and session guard.
export function setTestReminderScheduler(next: Scheduler | null): void { scheduler = next; }
export async function scheduleTestReminder(inSeconds: number): Promise<TestReminderResult> {
  if (!Number.isFinite(inSeconds) || inSeconds < 1 || inSeconds > 86400) throw new Error("Invalid reminder delay");
  if (!scheduler) throw new Error("Reminder service unavailable");
  return scheduler(inSeconds);
}

export function armForegroundReminders(entries: ReminderEntry[], deliver: (entry: ReminderEntry) => void): () => void {
  const timers = entries.map((entry) => setTimeout(() => deliver(entry), Math.max(0, Date.parse(entry.at) - Date.now())));
  return () => { for (const timer of timers) clearTimeout(timer); };
}

let pendingCall: string | null = null;
const callListeners = new Set<(id: string) => void>();
export function queueIncomingCall(id: string): void {
  pendingCall = id;
  for (const listener of callListeners) listener(id);
  if (callListeners.size) pendingCall = null;
}
export function onIncomingCall(listener: (id: string) => void): () => void {
  callListeners.add(listener);
  if (pendingCall !== null) {
    const id = pendingCall;
    pendingCall = null;
    listener(id);
  }
  return () => { callListeners.delete(listener); };
}

const audio = new Map<string, { text: string; blob: Blob }>();
export async function cacheReminderAudio(id: string, text: string, locale: string, signal: AbortSignal): Promise<void> {
  try {
    if (audio.get(id)?.text === text) return;
    const pending = pendingProcessingMode();
    if (pending) await pending;
    signal.throwIfAborted();
    const response = await fetch(apiUrl("/api/speak"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, locale }), signal });
    if (!response.ok || !(response.headers.get("content-type") ?? "").startsWith("audio/wav")) return;
    const blob = await response.blob();
    if (!signal.aborted && blob.size <= 5_000_000) {
      audio.set(id, { text, blob });
      signal.addEventListener("abort", () => audio.delete(id), { once: true });
    }
  } catch { /* Captions remain available when speech is unavailable. */ }
}
let stopPlaying: (() => void) | null = null;
export function stopCachedReminder(): void { stopPlaying?.(); }
export async function playCachedReminder(id: string, text: string, signal: AbortSignal): Promise<void> {
  const cached = audio.get(id);
  if (!cached || cached.text !== text || signal.aborted) return;
  const { blob } = cached;
  stopCachedReminder();
  const url = URL.createObjectURL(blob);
  const player = new Audio(url);
  const stop = () => {
    player.pause();
    URL.revokeObjectURL(url);
    signal.removeEventListener("abort", stop);
    if (stopPlaying === stop) stopPlaying = null;
  };
  stopPlaying = stop;
  signal.addEventListener("abort", stop, { once: true });
  player.onended = stop;
  player.onerror = stop;
  try { await player.play(); } catch { stop(); }
}
