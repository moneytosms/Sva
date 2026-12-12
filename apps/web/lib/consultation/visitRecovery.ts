import { VisitAudioRejected, type GapReason, type VisitAudioRepository, type VisitRecording } from "../db/visitAudio";
import type { VisitCapture } from "./visitCapture";

export function attachVisitLifecycle(cap: VisitCapture, win: EventTarget, doc: EventTarget & { visibilityState: string }): () => void {
  const onVisibility = () => { if (doc.visibilityState === "hidden") void cap.pause("backgrounded"); };
  const onHide = () => { void cap.pause("crashed"); };
  const onMute = () => { void cap.pause("interrupted"); };
  const onEnded = () => { void cap.pause("mic_lost"); };
  const tracks = cap.liveTracks();
  doc.addEventListener("visibilitychange", onVisibility);
  win.addEventListener("pagehide", onHide);
  for (const track of tracks) {
    track.addEventListener("mute", onMute);
    track.addEventListener("ended", onEnded);
  }
  return () => {
    doc.removeEventListener("visibilitychange", onVisibility);
    win.removeEventListener("pagehide", onHide);
    for (const track of tracks) {
      track.removeEventListener("mute", onMute);
      track.removeEventListener("ended", onEnded);
    }
  };
}

export async function findUnfinished(repo: VisitAudioRepository, profileId: string, live: ReadonlySet<string>): Promise<VisitRecording[]> {
  return (await repo.list(profileId)).filter((rec) => rec.state !== "stopped" && !live.has(rec.id));
}

export async function markInterrupted(repo: VisitAudioRepository, profileId: string, id: string): Promise<VisitRecording> {
  const rec = await repo.get(profileId, id);
  if (!rec) throw new VisitAudioRejected("not_found");
  if (rec.state !== "capturing") return rec;
  const last = rec.parts.at(-1);
  await repo.addGap(profileId, id, { atMs: last ? last.offsetMs + last.durationMs : 0, durationMs: null, reason: "crashed" });
  return repo.setState(profileId, id, "interrupted");
}

export type TimelineItem = { kind: "audio"; part: number; startMs: number; endMs: number } | { kind: "gap"; startMs: number; endMs: number | null; reason: GapReason };

export function timeline(rec: VisitRecording): TimelineItem[] {
  const items: TimelineItem[] = [
    ...rec.parts.map((part): TimelineItem => ({ kind: "audio", part: part.part, startMs: part.offsetMs, endMs: part.offsetMs + part.durationMs })),
    ...rec.gaps.map((gap): TimelineItem => ({ kind: "gap", startMs: gap.atMs, endMs: gap.durationMs === null ? null : gap.atMs + gap.durationMs, reason: gap.reason })),
  ];
  return items.sort((a, b) => a.startMs - b.startMs || (a.kind === b.kind ? 0 : a.kind === "audio" ? -1 : 1));
}

export function recordedMs(rec: VisitRecording): number {
  return rec.parts.reduce((total, part) => total + part.durationMs, 0);
}
