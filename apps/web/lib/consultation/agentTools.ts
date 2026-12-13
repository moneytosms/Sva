// Consultation tools for voice mode (#455). Consent comes only from the person's own
// words, matched here without a model: a tool call, which a model can emit, never grants it.
// Visit audio stays in memory, goes to the transcription job only, and is never sent to the agent.
import type { TranscriptSegment } from "@sva/contracts";
import { fetchCatalogue } from "@/lib/ayu/routedIntent";
import { activeGrant, type Grant, grant, revoke, stillValid } from "@/lib/consent/grants";
import type { LocaleCode } from "@/lib/db/profiles";
import { createT } from "@/lib/i18n/t";
import type { Session } from "@/lib/session/session";
import { type BatchRoute, batchRouteKey, transcribeRecording } from "./batchTranscribe";
import { suggestMedications } from "./extract";
import { FIXTURES } from "./fixtures";
import type { ConsultationDraft, DraftStore } from "./model";

const MAX_RECORDING_MS = 30 * 60_000;

export type VisitContext = {
  profileId: string;
  locale: LocaleCode;
  timezone: string;
  session: Session;
  isCurrent: (s: Session) => boolean;
  drafts: DraftStore; // the retained (IndexedDB) repository
  commit: <T>(session: Session, write: (profileId: string) => Promise<T>) => Promise<T>;
};

export type VisitCard =
  | { kind: "transcript"; sample: boolean; draftId: string; rows: { speaker: string; text: string }[] }
  | { kind: "proposal"; sample: boolean; draftId: string; items: { id: string; name: string; quotes: string[] }[] };

export type VisitToolResult = { forModel: Record<string, unknown>; card?: VisitCard };
export type VisitToolName = "start_consultation" | "stop_consultation" | "review_consultation";

type Recorder = {
  mimeType: string;
  state: string;
  start: (timeslice?: number) => void;
  stop: () => void;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
};

export type VisitDeps = {
  batchRoute: (signal: AbortSignal) => Promise<BatchRoute | null>;
  getUserMedia: () => Promise<MediaStream>;
  createRecorder: (stream: MediaStream) => Recorder;
  transcribe: typeof transcribeRecording;
  suggest: typeof suggestMedications;
};

export const browserVisitDeps: VisitDeps = {
  batchRoute: async (signal) => {
    const route = (await fetchCatalogue(signal))?.routes.find((r) => r.capability === "stt_long" && r.availability === "available");
    return route ? { routeId: route.routeId, version: route.version } : null;
  },
  getUserMedia: () => navigator.mediaDevices.getUserMedia({ audio: true }),
  createRecorder: (stream) => new MediaRecorder(stream) as unknown as Recorder,
  transcribe: transcribeRecording,
  suggest: suggestMedications,
};

const NO = ["no", "nope", "not now", "don't", "dont", "नहीं", "नही", "मत", "വേണ്ട", "അല്ല", "ഇല്ല"];
const YES = ["yes", "yeah", "yep", "ok", "okay", "sure", "go ahead", "haan", "हाँ", "हां", "ठीक है", "जी हाँ", "ശരി", "അതെ", "ആയിക്കോട്ടെ"];
const STOP = /\b(we(['’]?re| are) done|stop (recording|listening))\b|हो गया|रिकॉर्डिंग बंद|കഴിഞ്ഞു|നിർത്തൂ|നിർത്ത്/i;

export function spokenAnswer(utterance: string): "yes" | "no" | null {
  const text = utterance.toLowerCase().replace(/[.,!?।]/g, " ").replace(/\s+/g, " ").trim().replace(/^(ayu|आयु|ആയു) /, "");
  const padded = ` ${text} `;
  if (NO.some((w) => padded.includes(` ${w} `))) return "no";
  // A long sentence that happens to start with "ok" is not consent.
  if (text.split(" ").length > 5) return null;
  return YES.some((w) => padded.startsWith(` ${w} `)) ? "yes" : null;
}

export const isStopPhrase = (utterance: string) => STOP.test(utterance);

async function sha256(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const fail = (forModel: Record<string, unknown>): VisitToolResult => ({ forModel });

export async function visitResult(
  ctx: VisitContext, draft: ConsultationDraft, suggest: VisitDeps["suggest"] = suggestMedications, kind: VisitCard["kind"] = "transcript",
): Promise<VisitToolResult> {
  const t = createT(ctx.locale);
  const revision = (await ctx.drafts.revisions(ctx.profileId, draft.id)).at(-1);
  if (!revision) return fail({ error: "no_visit" });
  let found: Awaited<ReturnType<VisitDeps["suggest"]>>["suggestions"] | null = null;
  try {
    found = (await suggest(revision, {
      sessionId: ctx.session.id, consultationAt: draft.createdAt, timezone: ctx.timezone, signal: ctx.session.signal,
    })).suggestions;
  } catch {
    // The transcript is saved; the review screen can still read it.
  }
  if (!ctx.isCurrent(ctx.session)) return fail({ error: "profile_changed" });
  const sample = draft.source === "fixture";
  const say = [
    sample ? t("consultation.voice.sampleNote") : "",
    found === null ? t("consultation.voice.noSuggestions") : t("consultation.voice.heard", { n: found.length }),
  ].filter(Boolean).join(" ");
  return {
    // Counts only: transcript text never goes back to the agent.
    forModel: { proposalCount: found?.length ?? 0, turns: revision.segments.length, speakers: "not identified", sample, say },
    card: kind === "proposal"
      ? {
          kind, sample, draftId: draft.id,
          items: (found ?? []).map((s) => ({
            id: s.id, name: s.form.name,
            quotes: [...new Set(Object.values(s.evidence).flatMap((e) => (e ? [e.quote] : [])))],
          })),
        }
      : {
          kind, sample, draftId: draft.id,
          rows: revision.segments.map((s, i) => ({ speaker: t("consultation.cloud.turn", { n: i + 1 }), text: s.text })),
        },
  };
}

const latestVisit = async (ctx: VisitContext, match: (d: ConsultationDraft) => boolean) =>
  (await ctx.drafts.list(ctx.profileId)).find((d) => d.voice && match(d)) ?? null;

// The labelled fallback when recording or the service fails. Synthetic text, never presented as a real visit.
export async function createSampleDraft(ctx: VisitContext): Promise<ConsultationDraft | null> {
  const fixture = FIXTURES.find((f) => f.locale === ctx.locale) ?? FIXTURES[0];
  const existing = await latestVisit(ctx, (d) => d.source === "fixture" && d.fixtureId === fixture.id);
  if (!ctx.isCurrent(ctx.session)) return null;
  if (existing) return existing;
  const segments: TranscriptSegment[] = fixture.segments.map((text) => ({
    id: crypto.randomUUID(), text, startMs: null, endMs: null, speaker: "unknown", attributionSource: "none",
  }));
  const { draft } = await ctx.commit(ctx.session, (profileId) =>
    ctx.drafts.create({ profileId, source: "fixture", fixtureId: fixture.id, locale: fixture.locale, voice: true, segments }));
  return draft;
}

type Active = { session: Session; recorder: Recorder; stream: MediaStream; chunks: Blob[]; grant: Grant; route: BatchRoute; ownGrant: boolean; timer: ReturnType<typeof setTimeout> };
type Stopped = { session: Session; audio: Blob; grant: Grant; route: BatchRoute; ownGrant: boolean };

export function createConsultationTools(getContext: () => VisitContext | null, deps: VisitDeps = browserVisitDeps) {
  let pending: { sessionId: string; answer: "yes" | "no" | null } | null = null;
  let active: Active | null = null;
  let stopped: Stopped | null = null; // kept after a failed upload so "stop" again retries it
  let starting = false;

  const release = (a: Active) => {
    clearTimeout(a.timer);
    for (const track of a.stream.getTracks()) track.stop();
  };
  const dropGrant = (s: Stopped) => {
    if (s.ownGrant && stillValid(s.grant)) revoke(s.grant.profileId, "consultation_stt");
  };
  const sampleOffer = (ctx: VisitContext, error: string): VisitToolResult =>
    fail({ recording: false, error, fallback: "sample", say: createT(ctx.locale)("consultation.voice.failed") });

  async function start(): Promise<VisitToolResult> {
    const ctx = getContext();
    if (!ctx) return fail({ recording: false, error: "no_profile" });
    const t = createT(ctx.locale);
    const { session } = ctx;
    if (active && ctx.isCurrent(active.session)) return fail({ recording: true });
    const answer = pending?.sessionId === session.id ? pending.answer : null;
    if (answer === "no") {
      pending = null;
      return fail({ recording: false, refused: true, say: t("consultation.voice.refused") });
    }
    if (answer !== "yes") {
      pending = { sessionId: session.id, answer: null };
      return fail({ recording: false, consentNeeded: true, say: t("consultation.voice.consent") });
    }
    if (starting) return fail({ recording: false, error: "busy" });
    pending = null;
    starting = true;
    try {
      const route = await deps.batchRoute(session.signal);
      if (!ctx.isCurrent(session)) return fail({ recording: false, error: "profile_changed" });
      if (!route) return sampleOffer(ctx, "service_unavailable");
      let stream: MediaStream;
      try {
        stream = await deps.getUserMedia();
      } catch {
        return sampleOffer(ctx, "microphone");
      }
      if (!ctx.isCurrent(session)) {
        for (const track of stream.getTracks()) track.stop();
        return fail({ recording: false, error: "profile_changed" });
      }
      const held = activeGrant(ctx.profileId, "consultation_stt");
      const ownGrant = held?.route !== batchRouteKey(route);
      const g = ownGrant ? grant({ profileId: ctx.profileId, feature: "consultation_stt", route: batchRouteKey(route), noticeVersion: 1 }) : held!;
      const chunks: Blob[] = [];
      let recorder: Recorder;
      try {
        recorder = deps.createRecorder(stream);
        recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        recorder.start(1000);
      } catch {
        for (const track of stream.getTracks()) track.stop();
        return sampleOffer(ctx, "recorder");
      }
      const timer = setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); }, MAX_RECORDING_MS);
      const a: Active = { session, recorder, stream, chunks, grant: g, route, ownGrant, timer };
      active = a;
      stopped = null;
      session.signal.addEventListener("abort", () => {
        if (active !== a) return;
        active = null;
        if (recorder.state !== "inactive") recorder.stop();
        release(a);
      }, { once: true });
      return fail({ recording: true });
    } finally {
      starting = false;
    }
  }

  async function finish(a: Active): Promise<Blob> {
    if (a.recorder.state !== "inactive") {
      await new Promise<void>((resolve) => {
        a.recorder.onstop = () => resolve();
        a.recorder.stop();
      });
    }
    release(a);
    return new Blob(a.chunks, { type: a.recorder.mimeType });
  }

  async function stop(): Promise<VisitToolResult> {
    const ctx = getContext();
    if (!ctx) return fail({ error: "no_profile" });
    const a = active;
    if (a) {
      active = null;
      stopped = { session: a.session, audio: await finish(a), grant: a.grant, route: a.route, ownGrant: a.ownGrant };
    }
    const job = stopped;
    if (!job || job.session.id !== ctx.session.id) return fail({ error: "not_recording" });
    const hash = await sha256(job.audio);
    let draft = await latestVisit(ctx, (d) => d.audioSha256 === hash);
    if (!ctx.isCurrent(job.session)) return fail({ error: "profile_changed" });
    if (!draft) {
      const out = await deps.transcribe({
        parts: [{ blob: async () => job.audio, offsetMs: 0 }], grant: job.grant, route: job.route, locale: ctx.locale,
        sessionId: job.session.id, signal: job.session.signal, cancel: new AbortController().signal, onProgress: () => {},
      });
      if (!ctx.isCurrent(job.session)) return fail({ error: "profile_changed" });
      if (out.kind !== "done") return sampleOffer(ctx, "transcription_failed");
      draft = (await ctx.commit(job.session, (profileId) => ctx.drafts.create({
        profileId, source: "cloud", fixtureId: null, locale: ctx.locale, voice: true, audioSha256: hash, segments: out.imported.segments,
      }))).draft;
    }
    stopped = null;
    dropGrant(job);
    return visitResult(ctx, draft, deps.suggest);
  }

  async function review(): Promise<VisitToolResult> {
    const ctx = getContext();
    if (!ctx) return fail({ error: "no_profile" });
    const draft = await latestVisit(ctx, () => true);
    if (!ctx.isCurrent(ctx.session)) return fail({ error: "profile_changed" });
    return draft ? visitResult(ctx, draft, deps.suggest, "proposal") : fail({ error: "no_visit" });
  }

  async function useSample(): Promise<VisitToolResult> {
    const ctx = getContext();
    if (!ctx) return fail({ error: "no_profile" });
    const draft = await createSampleDraft(ctx);
    return draft ? visitResult(ctx, draft, deps.suggest) : fail({ error: "profile_changed" });
  }

  // Deterministic fast path: run before any model call. While `isRecording()` is true the
  // caller must send nothing to the agent.
  function matchUtterance(utterance: string): { name: VisitToolName; args: Record<string, never> } | null {
    const ctx = getContext();
    if (!ctx) return null;
    if (active && ctx.isCurrent(active.session)) return isStopPhrase(utterance) ? { name: "stop_consultation", args: {} } : null;
    if (pending?.sessionId !== ctx.session.id) return null;
    const answer = spokenAnswer(utterance);
    if (!answer) return null;
    pending.answer = answer;
    return { name: "start_consultation", args: {} };
  }

  const tools: Record<VisitToolName, () => Promise<VisitToolResult>> = {
    start_consultation: start, stop_consultation: stop, review_consultation: review,
  };
  return { tools, matchUtterance, useSample, isRecording: () => active !== null };
}
