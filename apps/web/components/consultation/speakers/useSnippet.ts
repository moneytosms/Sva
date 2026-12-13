import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import type { ConsultationDraft } from "@/lib/consultation/model";
import type { VisitRecording } from "@/lib/db/visitAudio";
import { sourceRecording } from "../CloudTranscribePanel";
import { useVisitRepo } from "../VisitRecordings";

// Plays one line's stretch of the recording. Null when the audio is no longer on the device.
export function useSnippet(draft: ConsultationDraft) {
  const repo = useVisitRepo();
  const session = useSession();
  const [recording, setRecording] = useState<VisitRecording | null>(null);
  const audio = useRef<{ el: HTMLAudioElement; url: string } | null>(null);
  const { id, profileId } = draft;

  const stop = () => {
    audio.current?.el.pause();
    if (audio.current) URL.revokeObjectURL(audio.current.url);
    audio.current = null;
  };

  useEffect(() => {
    let live = true;
    repo?.list(profileId).then(
      (rows) => { if (live) setRecording(sourceRecording(rows, id)); },
      () => {},
    );
    return () => { live = false; stop(); };
  }, [repo, profileId, id]);

  if (!repo || !recording) return null;
  return async (startMs: number, endMs: number) => {
    const part = recording.parts.filter((p) => p.bytes > 0 && p.offsetMs <= startMs).at(-1);
    if (!part) return;
    const blob = await repo.partBlob(profileId, recording.id, part.part).catch(() => null);
    if (!blob || session.signal.aborted) return;
    stop();
    const url = URL.createObjectURL(blob);
    const el = new Audio(url);
    audio.current = { el, url };
    const end = (endMs - part.offsetMs) / 1000;
    el.addEventListener("loadedmetadata", () => { el.currentTime = (startMs - part.offsetMs) / 1000; }, { once: true });
    el.addEventListener("timeupdate", () => { if (el.currentTime >= end) el.pause(); });
    await el.play().catch(() => {});
  };
}
