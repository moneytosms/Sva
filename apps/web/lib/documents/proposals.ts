import { TranscriptRevision } from "@sva/contracts";
import type { StoredDocument } from "@/lib/db/documents";
import { checkResponse, requestExtract } from "@/lib/consultation/extract";
import type { LocaleCode } from "@/lib/i18n/types";

export function revisionFromOcr(doc: StoredDocument, profileId: string, locale: LocaleCode, opts: { revisionId?: string; doctorConfirmed?: boolean } = {}) {
  const revision = TranscriptRevision.parse({
    consultationId: opts.revisionId ?? crypto.randomUUID(), profileId, revision: 1, source: "ocr", locale,
    segments: (doc.ocr?.lines ?? []).map((line) => ({ id: line.id, text: line.text, startMs: null, endMs: null,
      speaker: opts.doctorConfirmed ? "doctor" : "unknown", attributionSource: opts.doctorConfirmed ? "user_labeled" : "none" })),
  });
  return { revision, boxBySegmentId: new Map((doc.ocr?.lines ?? []).map((line) => [line.id, line.box])) };
}

// Stable IDs make repeated extraction of the same saved OCR suggestion idempotent.
async function suggestionId(doc: StoredDocument, suggestion: { form: unknown; evidence: Record<string, { segmentId: string; startChar: number; endChar: number; quote: string } | undefined> }): Promise<string> {
  const lines = doc.ocr?.lines ?? [];
  const evidence = Object.fromEntries(Object.entries(suggestion.evidence).map(([field, item]) => {
    if (!item) return [field, null];
    const index = lines.findIndex((line) => line.id === item.segmentId);
    return [field, { line: lines[index]?.text, occurrence: lines.slice(0, index).filter((line) => line.text === lines[index]?.text).length, start: item.startChar, end: item.endChar, quote: item.quote }];
  }));
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([doc.id, suggestion.form, evidence]))));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function extractDocumentProposals(doc: StoredDocument, opts: { profileId: string; locale: LocaleCode; timezone: string; signal: AbortSignal }) {
  const { revision, boxBySegmentId } = revisionFromOcr(doc, opts.profileId, opts.locale);
  const response = await requestExtract(revision, { sessionId: crypto.randomUUID(), consultationAt: new Date().toISOString(), timezone: opts.timezone, signal: opts.signal });
  const checked = checkResponse(revision, response);
  checked.suggestions = await Promise.all(checked.suggestions.map(async (suggestion) => ({ ...suggestion, id: await suggestionId(doc, suggestion) })));
  return { revision, checked, boxBySegmentId };
}
