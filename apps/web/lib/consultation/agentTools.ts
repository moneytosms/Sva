// Consultation tools for voice mode (#455). Recording starts only after the loop's confirm card,
// which the person answers and a model cannot. Visit audio stays in memory, goes to
// transcription only and is never sent to the agent.
import { TranscribeResponse, type TranscriptSegment } from "@sva/contracts";
import { registerFastPath, registerTool, type ToolContext, type ToolResult } from "@/lib/agent/registry";
import { fetchCatalogue } from "@/lib/ayu/routedIntent";
import { activeGrant, grant, revoke, stillValid } from "@/lib/consent/grants";
import type { LocaleCode } from "@/lib/db/profiles";
import { createT } from "@/lib/i18n/t";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";
import { draftFromTranscript } from "@/lib/voice/recorder";
import { type BatchRoute, batchRouteKey, transcribeRecording } from "./batchTranscribe";
import { suggestMedications } from "./extract";
import { FIXTURES } from "./fixtures";
import type { ConsultationDraft, DraftStore } from "./model";

// The server's synchronous limit is 120 s. Stopping just short keeps encoder padding inside it.
const WARN_MS = 100_000;
const SYNC_LIMIT_MS = 119_500;
const BATCH_LIMIT_MS = 30 * 60_000;
export const SAMPLE_ID = "sample-consultation";
const SAMPLE_URL = "/samples/sample-consultation.ogg";

export type VisitEnv = {
  profileId: string;
  locale: LocaleCode;
  timezone: string;
  signal: AbortSignal; // the working session's: a profile switch aborts it
  drafts: DraftStore; // the retained (IndexedDB) repository
  commit: <T>(write: (profileId: string) => Promise<T>) => Promise<T>;
};

type Recorder = {
  mimeType: string;
  state: string;
  start: (timeslice?: number) => void;
  stop: () => void;
  ondataavailable: ((e: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
};

export type VisitDeps = {
  connected: () => Promise<boolean>;
  batchRoute: (signal: AbortSignal) => Promise<BatchRoute | null>;
  getUserMedia: () => Promise<MediaStream>;
  createRecorder: (stream: MediaStream) => Recorder;
  fetcher: typeof fetch;
  suggest: typeof suggestMedications;
};

const connected = async () => {
  await pendingProcessingMode();
  return currentMode() === "connected";
};

export const browserVisitDeps: VisitDeps = {
  connected,
  batchRoute: async (signal) => {
    const route = (await fetchCatalogue(signal))?.routes.find((r) => r.capability === "stt_long" && r.availability === "available");
    return route ? { routeId: route.routeId, version: route.version } : null;
  },
  getUserMedia: () => navigator.mediaDevices.getUserMedia({ audio: true }),
  createRecorder: (stream) => new MediaRecorder(stream) as unknown as Recorder,
  fetcher: (input, init) => fetch(input, init),
  suggest: suggestMedications,
};

const notices = new Set<(say: string) => void>();
// Voice mode subscribes to speak the time warnings.
export function onVisitNotice(fn: (say: string) => void): () => void {
  notices.add(fn);
  return () => void notices.delete(fn);
}

async function sha256(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const latestVisit = async (env: VisitEnv, match: (d: ConsultationDraft) => boolean) =>
  (await env.drafts.list(env.profileId)).find((d) => d.voice && match(d)) ?? null;

// The Sva server's synchronous transcription. Null means nothing usable came back.
async function transcribeSync(audio: Blob, env: VisitEnv, fetcher: typeof fetch): Promise<TranscriptSegment[] | null> {
  const form = new FormData();
  form.set("metadata", JSON.stringify({
    purpose: "consultation", sessionId: crypto.randomUUID(), localeHint: env.locale, processing: "local",
    participantAttestation: true, externalProcessingConsent: false,
  }));
  form.set("audio", audio, "consultation");
  try {
    const res = await fetcher(apiUrl("/api/transcribe"), { method: "POST", body: form, signal: env.signal });
    if (res.status !== 200) return null;
    const body = TranscribeResponse.safeParse(await res.json());
    if (!body.success || body.data.source !== "local") return null;
    return draftFromTranscript(body.data, env.profileId, env.locale)?.segments ?? null;
  } catch {
    return null;
  }
}

// The labelled fallback when recording or the service fails: the synthetic sample clip through the
// same transcription, or the built-in sample text when the server cannot be used.
export async function createSampleDraft(
  env: VisitEnv, deps: Pick<VisitDeps, "connected" | "fetcher"> = browserVisitDeps,
): Promise<ConsultationDraft | null> {
  let segments: TranscriptSegment[] | null = null;
  let hash: string | undefined;
  let locale: LocaleCode = "en-IN";
  if (await deps.connected()) {
    try {
      const clip = await deps.fetcher(SAMPLE_URL, { signal: env.signal });
      if (clip.ok) {
        const audio = new Blob([await clip.arrayBuffer()], { type: "audio/ogg" });
        hash = await sha256(audio);
        const cached = await latestVisit(env, (d) => d.source === "fixture" && d.sourceSha256 === hash);
        if (cached) return env.signal.aborted ? null : cached;
        segments = await transcribeSync(audio, { ...env, locale }, deps.fetcher);
      }
    } catch {
      segments = null;
    }
  }
  if (!segments) {
    const fixture = FIXTURES.find((f) => f.locale === env.locale) ?? FIXTURES[0];
    locale = fixture.locale;
    hash = undefined;
    const existing = await latestVisit(env, (d) => d.source === "fixture" && d.fixtureId === fixture.id);
    if (existing) return env.signal.aborted ? null : existing;
    segments = fixture.segments.map((text) => ({
      id: crypto.randomUUID(), text, startMs: null, endMs: null, speaker: "unknown" as const, attributionSource: "none" as const,
    }));
  }
  if (env.signal.aborted) return null;
  const fixtureId = hash ? SAMPLE_ID : FIXTURES.find((f) => f.locale === locale)!.id;
  const rows = segments;
  const { draft } = await env.commit((profileId) =>
    env.drafts.create({ profileId, source: "fixture", fixtureId, locale, voice: true, sourceSha256: hash, segments: rows }));
  return draft;
}

async function visitResult(
  env: VisitEnv, draft: ConsultationDraft, suggest: VisitDeps["suggest"], kind: "transcript" | "proposal",
): Promise<ToolResult> {
  const t = createT(env.locale);
  const revision = (await env.drafts.revisions(env.profileId, draft.id)).at(-1);
  if (!revision) return { forModel: { error: "no_visit" } };
  let found: Awaited<ReturnType<VisitDeps["suggest"]>>["suggestions"] | null = null;
  try {
    found = (await suggest(revision, {
      sessionId: crypto.randomUUID(), consultationAt: draft.createdAt, timezone: env.timezone, signal: env.signal,
    })).suggestions;
  } catch {
    // The transcript is saved; the review screen can still read it.
  }
  if (env.signal.aborted) return { forModel: { error: "profile_changed" } };
  const sample = draft.source === "fixture";
  const label = t("consultation.source.fixture");
  const say = [
    sample ? t("consultation.voice.sampleNote") : "",
    found === null ? t("consultation.voice.noSuggestions") : t("consultation.voice.heard", { n: found.length }),
  ].filter(Boolean).join(" ");
  const first = kind === "proposal" ? found?.[0] : undefined;
  return {
    // Counts only: transcript text never goes back to the agent.
    forModel: { proposalCount: found?.length ?? 0, speakers: "not identified", sample },
    say,
    card: first
      ? {
          kind: "proposal", consultationId: draft.id, proposalId: first.id, sample,
          fields: [
            ...(sample ? [{ field: label, value: null }] : []),
            ...Object.entries(first.evidence).flatMap(([field, e]) => (e ? [{ field, value: e.quote }] : [])),
          ],
        }
      : {
          kind: "transcript", consultationId: draft.id, sample,
          segments: [
            ...(sample ? [{ speaker: "unknown", text: label }] : []),
            ...revision.segments.map((s) => ({ speaker: s.speaker, text: s.text })),
          ],
        },
  };
}

type Active = { signal: AbortSignal; recorder: Recorder; stream: MediaStream; chunks: Blob[]; route: BatchRoute | null; timers: ReturnType<typeof setTimeout>[] };
type Stopped = { signal: AbortSignal; audio: Blob; route: BatchRoute | null };

export function createConsultationTools(deps: VisitDeps = browserVisitDeps) {
  let active: Active | null = null;
  let stopped: Stopped | null = null; // kept after a failed upload so "we're done" again retries it
  let starting = false;

  const release = (a: Active) => {
    for (const timer of a.timers) clearTimeout(timer);
    for (const track of a.stream.getTracks()) track.stop();
  };

  async function start(env: VisitEnv, confirm: ToolContext["confirm"]): Promise<ToolResult> {
    const t = createT(env.locale);
    const { signal } = env;
    const offerSample = (error: string): ToolResult =>
      ({ forModel: { recording: false, error, fallback: "sample" }, say: t("consultation.voice.failed"), card: { kind: "sample_offer" } });
    if (active && !active.signal.aborted) return { forModel: { recording: true }, say: t("consultation.voice.still") };
    if (starting) return { forModel: { recording: false, error: "busy" } };
    starting = true;
    try {
      if (!(await deps.connected())) return { ...offerSample("device_only"), unavailable: "device_only" };
      const route = await deps.batchRoute(signal);
      const place = route ? t("consultation.voice.placeCloud") : t("consultation.voice.placeServer");
      const yes = await confirm({
        kind: "confirm",
        title: t("consultation.title"),
        readback: route ? t("consultation.voice.consentCloud") : t("consultation.voice.consent"),
        fields: [{ label: t("consultation.record.consent.destination"), value: place }],
      });
      if (signal.aborted) return { forModel: { recording: false, error: "profile_changed" } };
      if (!yes) return { forModel: { recording: false, refused: true }, say: t("consultation.voice.refused") };
      let stream: MediaStream;
      try {
        stream = await deps.getUserMedia();
      } catch {
        return offerSample("microphone");
      }
      const chunks: Blob[] = [];
      let recorder: Recorder;
      try {
        if (signal.aborted) throw new Error("profile changed");
        recorder = deps.createRecorder(stream);
        recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        recorder.start(1000);
      } catch {
        for (const track of stream.getTracks()) track.stop();
        return offerSample("recorder");
      }
      const tell = (say: string) => { for (const fn of notices) fn(say); };
      const timers = [
        setTimeout(() => { if (recorder.state !== "inactive") recorder.stop(); tell(t("consultation.voice.limit")); }, route ? BATCH_LIMIT_MS : SYNC_LIMIT_MS),
        ...(route ? [] : [setTimeout(() => tell(t("consultation.voice.warn")), WARN_MS)]),
      ];
      const a: Active = { signal, recorder, stream, chunks, route, timers };
      active = a;
      stopped = null;
      signal.addEventListener("abort", () => {
        if (active !== a) return;
        active = null;
        if (recorder.state !== "inactive") recorder.stop();
        release(a);
      }, { once: true });
      return { forModel: { recording: true }, say: route ? t("consultation.voice.started") : t("consultation.voice.startedShort") };
    } finally {
      starting = false;
    }
  }

  async function transcribeBatch(env: VisitEnv, audio: Blob, route: BatchRoute): Promise<TranscriptSegment[] | null> {
    const key = batchRouteKey(route);
    const held = activeGrant(env.profileId, "consultation_stt");
    const g = held?.route === key ? held : grant({ profileId: env.profileId, feature: "consultation_stt", route: key, noticeVersion: 1 });
    try {
      const out = await transcribeRecording({
        parts: [{ blob: async () => audio, offsetMs: 0 }], grant: g, route, locale: env.locale, sessionId: crypto.randomUUID(),
        signal: env.signal, cancel: new AbortController().signal, onProgress: () => {}, fetcher: deps.fetcher,
      });
      return out.kind === "done" ? out.imported.segments : null;
    } finally {
      if (g !== held && stillValid(g)) revoke(env.profileId, "consultation_stt");
    }
  }

  async function stop(env: VisitEnv): Promise<ToolResult> {
    const a = active;
    if (a) {
      active = null;
      if (a.recorder.state !== "inactive") {
        await new Promise<void>((resolve) => {
          a.recorder.onstop = () => resolve();
          a.recorder.stop();
        });
      }
      release(a);
      stopped = { signal: a.signal, audio: new Blob(a.chunks, { type: a.recorder.mimeType || a.chunks[0]?.type }), route: a.route };
    }
    const job = stopped;
    if (!job || job.signal !== env.signal || env.signal.aborted) return { forModel: { error: "not_recording" } };
    const hash = await sha256(job.audio);
    let draft = await latestVisit(env, (d) => d.sourceSha256 === hash);
    if (!draft) {
      const segments = job.route ? await transcribeBatch(env, job.audio, job.route) : await transcribeSync(job.audio, env, deps.fetcher);
      if (env.signal.aborted) return { forModel: { error: "profile_changed" } };
      if (!segments) {
        const offline = !(await deps.connected());
        return {
          ...(offline ? { unavailable: "device_only" as const } : {}),
          forModel: { error: "transcription_failed", fallback: "sample" }, say: createT(env.locale)("consultation.voice.failed"),
          card: { kind: "sample_offer" },
        };
      }
      draft = await env.commit(async (profileId) => (await env.drafts.create({
        profileId, source: job.route ? "cloud" : "local", fixtureId: null, locale: env.locale, voice: true, sourceSha256: hash, segments,
      })).draft);
    }
    if (env.signal.aborted) return { forModel: { error: "profile_changed" } };
    stopped = null;
    return visitResult(env, draft, deps.suggest, "transcript");
  }

  async function review(env: VisitEnv): Promise<ToolResult> {
    const draft = await latestVisit(env, () => true);
    return draft ? visitResult(env, draft, deps.suggest, "proposal") : { forModel: { error: "no_visit" } };
  }

  async function sample(env: VisitEnv): Promise<ToolResult> {
    const draft = await createSampleDraft(env, deps);
    return draft ? visitResult(env, draft, deps.suggest, "transcript") : { forModel: { error: "profile_changed" } };
  }

  // While recording, everything heard is handled here so none of it reaches the model.
  const rule = (said: string) => {
    if (!active || active.signal.aborted) return null;
    const stopPhrase = /^(?:(?:we re|we are) done(?: .*)?|stop(?: listening| recording)?|बंद करो|रुको|हो गया|നിർത്തൂ|നിർത്തുക|കഴിഞ്ഞു)$/u.test(said);
    return { id: "", name: stopPhrase ? "stop_consultation" as const : "start_consultation" as const, args: {} };
  };

  return { start, stop, review, sample, rule, isRecording: () => active !== null && !active.signal.aborted };
}

export const consultationTools = createConsultationTools();

// The agent gives a short locale and its repositories; turn that into what the tools need.
const run = (tool: (env: VisitEnv, ctx: ToolContext) => Promise<ToolResult>) => async (_args: Record<string, unknown>, ctx: ToolContext) => {
  const drafts = ctx.repos.consultations;
  if (!drafts) return { forModel: { error: "storage_unavailable" } };
  return tool({
    profileId: ctx.profileId, locale: `${ctx.locale}-IN`, timezone: ctx.timeZone, signal: ctx.signal, drafts, commit: ctx.commit,
  }, ctx);
};

registerTool("start_consultation", run((env, ctx) => consultationTools.start(env, ctx.confirm)), { write: true });
registerTool("stop_consultation", run(consultationTools.stop), { write: true });
registerTool("review_consultation", run(consultationTools.review));
registerFastPath(consultationTools.rule);
