import type { ImportedTurns } from "@/lib/consultation/batchTranscribe";
import type { ConsultationDraft } from "@/lib/consultation/model";

// Which detected voice each imported line belongs to, valid for one revision.
export type Voices = { consultationId: string; revision: number; bySegment: Record<string, number> };

export function voicesOf(draft: ConsultationDraft, imported: ImportedTurns): Voices | null {
  const bySegment = Object.fromEntries(imported.segments.flatMap((s, i) => {
    const turn = imported.turns[i];
    return turn === null ? [] : [[s.id, turn]];
  }));
  // The import added one revision to the draft it was made from.
  return Object.keys(bySegment).length
    ? { consultationId: draft.id, revision: draft.latestRevision + 1, bySegment }
    : null;
}
