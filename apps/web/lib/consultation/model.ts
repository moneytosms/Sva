import { TranscriptRevision, type TranscriptSegment } from "@sva/contracts";
import { z } from "zod";
import { StampFields } from "@/lib/db/idb";
import type { LocaleCode } from "@/lib/db/profiles";
import { maskSegments } from "./redact";
import { type PreparedQuestion, type QuestionAnswer, VisitQuestions } from "./questions";

// Allow 60 one-minute segments plus shorter segments at pauses and part boundaries.
export const MAX_SEGMENTS = 300;
export const MAX_SEGMENT_CHARS = 5000;
export const RETENTION_POLICY_VERSION = "draft-retention-1";

export type DraftSource = "manual" | "fixture" | "local" | "cloud";

export const ConsultationDraft = z.strictObject({
  ...StampFields,
  id: z.uuid(),
  profileId: z.uuid(),
  source: z.enum(["manual", "fixture", "local", "cloud"]),
  fixtureId: z.string().nullable(),
  locale: z.enum(["en-IN", "ml-IN", "hi-IN"]),
  retained: z.boolean(),
  consentId: z.uuid().nullable(),
  status: z.literal("draft"),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  latestRevision: z.number().int().min(1),
  questions: VisitQuestions.optional(),
  // Set for drafts from voice mode or the sample button, which get a resume card until reviewed.
  voice: z.boolean().optional(),
  // Lets a retry of the same recording reuse its transcript.
  sourceSha256: z.string().optional(),
});
export type ConsultationDraft = z.infer<typeof ConsultationDraft>;

// Stored revision = contract TranscriptRevision plus when it was saved. Never updated after insert.
export const StoredRevision = TranscriptRevision.and(z.strictObject({ ...StampFields, savedAt: z.iso.datetime() }));
export type StoredRevision = z.infer<typeof StoredRevision>;

export const RetentionConsent = z.strictObject({
  ...StampFields,
  id: z.uuid(),
  profileId: z.uuid(),
  consultationId: z.uuid(),
  scope: z.literal("retain"),
  grantedAt: z.iso.datetime(),
  revokedAt: z.iso.datetime().nullable(),
  policyVersion: z.literal(RETENTION_POLICY_VERSION),
});
export type RetentionConsent = z.infer<typeof RetentionConsent>;

export type NewDraft = {
  profileId: string;
  source: DraftSource;
  fixtureId: string | null;
  locale: LocaleCode;
  segments: TranscriptSegment[];
  questions?: PreparedQuestion[];
  voice?: boolean;
  sourceSha256?: string;
};

export class DraftConflict extends Error {
  constructor() {
    super("This transcript changed since you opened it. Reload it and try again.");
    this.name = "DraftConflict";
  }
}

export class DraftNotFound extends Error {
  constructor() {
    super("Transcript not found for this profile.");
    this.name = "DraftNotFound";
  }
}

// An earlier revision without the old wording of the scrubbed lines.
export function scrubRevision(old: StoredRevision, next: StoredRevision, scrub: readonly string[]): StoredRevision {
  const texts = new Map(next.segments.map((s) => [s.id, s.text]));
  const segments = old.segments.flatMap((s) => {
    if (!scrub.includes(s.id)) return [s];
    const text = texts.get(s.id);
    return text === undefined ? [] : [{ ...s, text }];
  });
  return { ...old, segments: segments.length ? segments : next.segments };
}

// Same interface for retained (IndexedDB) and session-only (memory) drafts.
export interface DraftStore {
  readonly retained: boolean;
  create(input: NewDraft): Promise<{ draft: ConsultationDraft; revision: StoredRevision }>;
  list(profileId: string): Promise<ConsultationDraft[]>;
  revisions(profileId: string, id: string): Promise<StoredRevision[]>;
  // `scrub` names lines the person blacked out or removed: earlier revisions lose that wording too.
  addRevision(profileId: string, id: string, expected: number, segments: TranscriptSegment[], scrub?: readonly string[]): Promise<StoredRevision>;
  setQuestionAnswer(profileId: string, id: string, expected: number, questionId: string, answer: QuestionAnswer): Promise<ConsultationDraft>;
  discard(profileId: string, id: string): Promise<void>;
}

export function buildDraft(input: NewDraft, retained: boolean, consentId: string | null, now: string): ConsultationDraft {
  return ConsultationDraft.parse({
    id: crypto.randomUUID(),
    profileId: input.profileId,
    source: input.source,
    fixtureId: input.fixtureId,
    locale: input.locale,
    retained,
    consentId,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    latestRevision: 1,
    voice: input.voice,
    sourceSha256: input.sourceSha256,
    questions: input.questions?.map(({ id, text, locale }) => ({ id, text, locale, answerSegmentId: null })),
  });
}

export function buildRevision(d: ConsultationDraft, revision: number, segments: TranscriptSegment[], now: string): StoredRevision {
  if (segments.length > MAX_SEGMENTS) throw new Error("Too many segments");
  return StoredRevision.parse({
    consultationId: d.id,
    profileId: d.profileId,
    revision,
    source: d.source,
    locale: d.locale,
    segments: maskSegments(segments),
    savedAt: now,
  });
}
