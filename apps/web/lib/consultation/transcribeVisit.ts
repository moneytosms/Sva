import type { TranscriptSegment } from "@sva/contracts";
import { VisitAudioRejected, type VisitAudioRepository } from "@/lib/db/visitAudio";
import type { LocalSpeech } from "@/lib/platform/speech";
import type { Session } from "@/lib/session/session";
import { planWindows, reconcile, toSegments, type AbsWord, type WindowResult } from "./longform";
import { MAX_SEGMENTS, type DraftStore } from "./model";

export type DecodePcm = (audio: Blob) => Promise<Int16Array>; // mono 16 kHz
export type TranscribeVisitArgs = {
  repo: VisitAudioRepository;
  drafts: DraftStore;
  speech: LocalSpeech;
  decode: DecodePcm;
  profileId: string;
  recordingId: string;
  session: Session;
  isCurrent: (s: Session) => boolean;
  onProgress?: (done: number, total: number) => void;
};

export class TranscribeVisitError extends Error {
  constructor(readonly code: "audio_deleted" | "empty" | "too_many_segments" | "stale" | "unavailable") {
    super(code);
    this.name = "TranscribeVisitError";
  }
}

export async function transcribeVisit(a: TranscribeVisitArgs): Promise<{
  consultationId: string; uncertainSegmentIds: string[]; unheardMs: number;
}> {
  const { repo, drafts, speech, session, profileId, recordingId } = a;
  function check() {
    if (session.signal.aborted || session.profileId !== profileId || !a.isCurrent(session)) {
      throw new TranscribeVisitError("stale");
    }
  }

  check();
  const recording = await repo.get(profileId, recordingId);
  check();
  if (!recording) throw new TranscribeVisitError("unavailable");
  if (recording.audioDeleted) throw new TranscribeVisitError("audio_deleted");
  const { locale, parts, gaps } = recording;
  const readiness = await speech.readiness(locale, "stt");
  check();
  if (readiness.state !== "ready") throw new TranscribeVisitError("unavailable");

  const plans = parts.map(part => planWindows(part.durationMs));
  const total = plans.reduce((n, windows) => n + windows.length, 0);
  const words: AbsWord[] = [];
  let done = 0;
  let unheardMs = 0;
  for (const [i, part] of parts.entries()) {
    if (!plans[i].length) continue;
    let pcm: Int16Array;
    try {
      const blob = await repo.partBlob(profileId, recordingId, part.part);
      check();
      pcm = await a.decode(blob);
    } catch (error) {
      check();
      throw new TranscribeVisitError(error instanceof VisitAudioRejected && error.code === "audio_deleted"
        ? "audio_deleted" : "unavailable");
    }
    check();
    const results: WindowResult[] = [];
    for (const window of plans[i]) {
      const slice = pcm.slice(window.startMs * 16, window.endMs * 16);
      try {
        const result = await speech.transcribe(slice, locale, session.signal);
        results.push({ window, words: result.words, uncertain: result.uncertain, failed: false });
      } catch (error) {
        check();
        if (error instanceof Error && error.name === "AbortError") throw new TranscribeVisitError("stale");
        results.push({ window, words: [], uncertain: false, failed: true });
      }
      check();
      a.onProgress?.(++done, total);
      check();
    }
    // Resolve overlaps on the part's own clock before shifting to the recording timeline.
    const aligned = reconcile(results);
    for (const word of aligned.words) {
      words.push({ ...word, startMs: word.startMs + part.offsetMs, endMs: word.endMs + part.offsetMs });
    }
    for (const span of aligned.unheard) unheardMs += span.endMs - span.startMs;
  }

  const breaks = [...parts.map(p => p.offsetMs), ...gaps.map(g => g.atMs)];
  const grouped = toSegments(words, breaks);
  if (!grouped.length) throw new TranscribeVisitError("empty");
  if (grouped.length > MAX_SEGMENTS) throw new TranscribeVisitError("too_many_segments");
  const uncertainSegmentIds: string[] = [];
  const segments = grouped.map(({ uncertain, ...segment }): TranscriptSegment => {
    const id = crypto.randomUUID();
    if (uncertain) uncertainSegmentIds.push(id);
    return { ...segment, id, speaker: "unknown", attributionSource: "none" };
  });
  check();
  const { draft } = await drafts.create({ profileId, source: "local", fixtureId: null, locale, segments });
  check();
  await repo.linkTranscript(profileId, recordingId, draft.id, uncertainSegmentIds);
  check();
  return { consultationId: draft.id, uncertainSegmentIds, unheardMs };
}
