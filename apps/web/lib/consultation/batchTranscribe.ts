// Optional cloud transcription of one recorded visit (#380). Audio leaves the device only
// after the person reads the preview and presses Send, and only with a current
// consultation_stt grant for the same catalogue route and version. Every reply is checked
// against that grant: turning it off, a profile switch or Cancel stops polling, asks the
// service to stop the job and drops whatever comes back. The service may not support
// cancelling or deleting a job; the person is told what it reported, never more.
// Nothing here writes a record; importing is a separate step through the local store.
import { TranscribeJobCreated, TranscribeJobStatus, type TranscriptSegment } from "@sva/contracts";
import { z } from "zod";
import { intentRouteKey } from "@/lib/ayu/routedIntent";
import { type Grant, stillValid, subscribe } from "@/lib/consent/grants";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";
import type { LocaleCode } from "@/lib/db/profiles";
import { DraftConflict, type DraftStore, MAX_SEGMENT_CHARS, MAX_SEGMENTS } from "./model";

export type BatchRoute = { routeId: string; version: number };
type Status = z.infer<typeof TranscribeJobStatus>;
export type Deletion = Status["deletion"];

// The same `routeId@version` key as the other routed features.
export const batchRouteKey = (route: BatchRoute) => intentRouteKey(route);

export type FailReason = "unavailable" | "too_large" | "locale" | "expired" | "failed";

export type StartOutcome =
  | { kind: "started"; handle: string; expiresAt: string; processors: string[] }
  | { kind: "no_grant" }
  | { kind: "revoked" }
  | { kind: "failed"; reason: FailReason };

export type PollOutcome = { kind: "status"; status: Status } | { kind: "revoked" } | { kind: "failed"; reason: FailReason };

export type CancelOutcome = { stopped: boolean; deletion: Deletion };

const ErrorBody = z.object({ error: z.object({ code: z.string() }) });
const DeletionOnly = z.strictObject({ deletion: z.enum(["requested", "not_supported"]) });

function reasonOf(status: number, body: unknown): FailReason {
  const code = ErrorBody.safeParse(body).data?.error.code;
  if (status === 403 || code === "CONSENT_REQUIRED") return "unavailable";
  if (status === 413 || code === "AUDIO_TOO_LONG") return "too_large";
  if (code === "UNSUPPORTED_LOCALE") return "locale";
  if (status === 404) return "expired";
  return "failed";
}

const valid = (g: Grant | null, route: BatchRoute): g is Grant =>
  g !== null && g.feature === "consultation_stt" && g.route === batchRouteKey(route) && stillValid(g);

// Runs one request that is dropped the moment the grant stops being current.
async function guarded<T>(
  grant: Grant, signal: AbortSignal, request: (s: AbortSignal) => Promise<T>,
): Promise<{ kind: "ok"; value: T } | { kind: "revoked" } | { kind: "error" }> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const cancelled = () => signal.aborted || controller.signal.aborted || !stillValid(grant);
  const unsubscribe = subscribe(() => { if (!stillValid(grant)) abort(); });
  signal.addEventListener("abort", abort, { once: true });
  try {
    const startup = pendingProcessingMode();
    if (startup) await startup;
    if (cancelled() || currentMode() !== "connected") return { kind: "revoked" };
    const value = await request(controller.signal);
    return cancelled() || currentMode() !== "connected" ? { kind: "revoked" } : { kind: "ok", value };
  } catch {
    return cancelled() ? { kind: "revoked" } : { kind: "error" };
  } finally {
    unsubscribe();
    signal.removeEventListener("abort", abort);
  }
}

const read = async (res: Response) => ({ status: res.status, body: (await res.json().catch(() => null)) as unknown });

export async function startJob(
  audio: Blob, grant: Grant | null, route: BatchRoute, signal: AbortSignal,
  options: { locale: LocaleCode; sessionId: string; fetcher?: typeof fetch },
): Promise<StartOutcome> {
  if (!valid(grant, route)) return { kind: "no_grant" };
  const form = new FormData();
  form.set("metadata", JSON.stringify({
    purpose: "consultation", sessionId: options.sessionId, localeHint: options.locale, processing: "cloud",
    // A visit recording exists only after everyone present agreed to it (#309).
    participantAttestation: true, externalProcessingConsent: true,
    binding: {
      grantId: grant.id, feature: grant.feature, noticeVersion: grant.noticeVersion,
      routeId: route.routeId, routeVersion: route.version,
    },
  }));
  form.set("audio", audio, "visit");
  const fetcher = options.fetcher ?? fetch;
  const out = await guarded(grant, signal, async (s) => read(await fetcher(apiUrl("/api/transcribe/jobs"), {
    method: "POST", body: form, signal: s, cache: "no-store", redirect: "error",
  })));
  if (out.kind !== "ok") return out.kind === "revoked" ? out : { kind: "failed", reason: "failed" };
  const { status, body } = out.value;
  if (status !== 202) return { kind: "failed", reason: reasonOf(status, body) };
  const created = TranscribeJobCreated.safeParse(body);
  if (!created.success) return { kind: "failed", reason: "failed" };
  const { meta } = created.data;
  if (meta.routeId !== route.routeId || meta.routeVersion !== route.version) return { kind: "failed", reason: "failed" };
  return {
    kind: "started", handle: created.data.jobHandle, expiresAt: created.data.expiresAt,
    processors: meta.processors.map((p) => p.name),
  };
}

const jobPath = (handle: string) => apiUrl(`/api/transcribe/jobs/${encodeURIComponent(handle)}`);

export async function pollJob(
  handle: string, grant: Grant, signal: AbortSignal, fetcher: typeof fetch = fetch,
): Promise<PollOutcome> {
  if (!stillValid(grant)) return { kind: "revoked" };
  const out = await guarded(grant, signal, async (s) => read(await fetcher(jobPath(handle), {
    method: "GET", signal: s, cache: "no-store", redirect: "error",
  })));
  if (out.kind !== "ok") return out.kind === "revoked" ? out : { kind: "failed", reason: "failed" };
  const { status, body } = out.value;
  if (status !== 200) return { kind: "failed", reason: reasonOf(status, body) };
  const parsed = TranscribeJobStatus.safeParse(body);
  return parsed.success ? { kind: "status", status: parsed.data } : { kind: "failed", reason: "failed" };
}

// Asks the service to stop the job and delete what it holds. Sent even after the grant is
// turned off, since it only asks to remove data. Reports what the service said it did.
export async function cancelJob(handle: string, fetcher: typeof fetch = fetch): Promise<CancelOutcome> {
  try {
    const res = await fetcher(jobPath(handle), { method: "DELETE", cache: "no-store", redirect: "error" });
    const body: unknown = await res.json().catch(() => null);
    if (res.status === 200) {
      const parsed = TranscribeJobStatus.safeParse(body);
      if (parsed.success) return { stopped: parsed.data.state === "cancelled", deletion: parsed.data.deletion };
    }
    const only = DeletionOnly.safeParse(body);
    if ((res.status === 202 || res.status === 501) && only.success) return { stopped: false, deletion: only.data.deletion };
  } catch {
    // Unknown outcome: report it as unknown, never as deleted.
  }
  return { stopped: false, deletion: "unknown" };
}

// Above the contract's highest turn number.
export const VOICES_PER_PART = 100;

export type ImportedTurns = { segments: TranscriptSegment[]; turns: (number | null)[] };

// Each imported paragraph is one speaker turn: consecutive provider segments of the same
// turn are joined, so paragraph breaks are the turn markers. Speakers stay unknown; the
// person names them in the editor if they want. Times are shifted by the part's offset.
export function toImported(status: Status, offsetMs: number): ImportedTurns {
  const turnOf = new Map(status.turns.map((t) => [t.segmentId, t.turn]));
  const segments: TranscriptSegment[] = [];
  const turns: (number | null)[] = [];
  for (const s of status.transcript?.segments ?? []) {
    const text = s.text.trim();
    if (!text) continue;
    const turn = turnOf.get(s.id) ?? null;
    const startMs = s.startMs === null ? null : s.startMs + offsetMs;
    const endMs = s.endMs === null ? null : s.endMs + offsetMs;
    const last = segments.at(-1);
    if (last && turn !== null && turns.at(-1) === turn && Array.from(last.text).length + 1 + Array.from(text).length <= MAX_SEGMENT_CHARS) {
      last.text = `${last.text} ${text}`;
      if (last.startMs !== null && last.endMs !== null && endMs !== null) last.endMs = Math.max(last.endMs, endMs);
      else { last.startMs = null; last.endMs = null; }
      continue;
    }
    segments.push({ id: crypto.randomUUID(), text, startMs, endMs, speaker: "unknown", attributionSource: "none" });
    turns.push(turn);
  }
  return { segments, turns };
}

export type BatchPart = { blob: () => Promise<Blob>; offsetMs: number };
export type BatchProgress = { part: number; total: number; state: "uploading" | "queued" | "running" };
export type BatchResult =
  | { kind: "done"; imported: ImportedTurns; processors: string[]; deletion: Deletion }
  | { kind: "no_grant" }
  | { kind: "revoked"; deletion: Deletion | null }
  | { kind: "cancelled"; deletion: Deletion | null }
  | { kind: "failed"; reason: FailReason; deletion: Deletion | null };

const sleepFor = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  const timer = setTimeout(done, ms);
  function done() {
    clearTimeout(timer);
    signal.removeEventListener("abort", done);
    resolve();
  }
  signal.addEventListener("abort", done, { once: true });
});

// One job per recorded part, in order, so each upload is one decodable file. `cancel` is
// the person's Cancel; `signal` is the session's (a profile switch aborts it).
export async function transcribeRecording(a: {
  parts: BatchPart[]; grant: Grant | null; route: BatchRoute; locale: LocaleCode; sessionId: string;
  signal: AbortSignal; cancel: AbortSignal; onProgress: (p: BatchProgress) => void;
  fetcher?: typeof fetch; sleep?: (ms: number, signal: AbortSignal) => Promise<void>; intervalMs?: number; maxPolls?: number;
}): Promise<BatchResult> {
  const { grant, route } = a;
  if (!valid(grant, route)) return { kind: "no_grant" };
  const fetcher = a.fetcher ?? fetch;
  const sleep = a.sleep ?? sleepFor;
  const stop = AbortSignal.any([a.signal, a.cancel]);
  const segments: TranscriptSegment[] = [];
  const turns: (number | null)[] = [];
  let processors: string[] = [];
  let deletion: Deletion = "unknown";
  const total = a.parts.length;
  const ended = async (handle: string | null, why: "revoked" | "cancelled" | FailReason): Promise<BatchResult> => {
    const asked = handle ? (await cancelJob(handle, fetcher)).deletion : null;
    if (why === "revoked" || why === "cancelled") return { kind: why, deletion: asked };
    return { kind: "failed", reason: why, deletion: asked };
  };
  const why = () => (a.cancel.aborted && !a.signal.aborted && stillValid(grant) ? "cancelled" : "revoked");

  for (const [i, part] of a.parts.entries()) {
    a.onProgress({ part: i + 1, total, state: "uploading" });
    let blob: Blob;
    try {
      blob = await part.blob();
    } catch {
      return { kind: "failed", reason: "failed", deletion: null };
    }
    if (stop.aborted || !stillValid(grant)) return ended(null, why());
    const started = await startJob(blob, grant, route, stop, { locale: a.locale, sessionId: a.sessionId, fetcher });
    if (started.kind === "no_grant" || started.kind === "revoked") return ended(null, why());
    if (started.kind === "failed") return ended(null, started.reason);
    processors = started.processors;
    let polls = 0;
    for (;;) {
      await sleep(a.intervalMs ?? 4000, stop);
      if (stop.aborted || !stillValid(grant)) return ended(started.handle, why());
      if (++polls > (a.maxPolls ?? 900)) return ended(started.handle, "failed");
      const polled = await pollJob(started.handle, grant, stop, fetcher);
      if (polled.kind === "revoked") return ended(started.handle, why());
      if (polled.kind === "failed") return ended(polled.reason === "expired" ? null : started.handle, polled.reason);
      const { status } = polled;
      if (status.state === "queued" || status.state === "running") {
        a.onProgress({ part: i + 1, total, state: status.state });
        continue;
      }
      if (status.state !== "done") return { kind: "failed", reason: "failed", deletion: status.deletion };
      deletion = status.deletion;
      const got = toImported(status, part.offsetMs);
      segments.push(...got.segments);
      // The service numbers voices per upload, so a later part's voices are kept separate.
      turns.push(...got.turns.map((t) => (t === null ? null : i * VOICES_PER_PART + t)));
      break;
    }
  }
  if (!stillValid(grant) || a.signal.aborted) return { kind: "revoked", deletion };
  if (segments.length === 0 || segments.length > MAX_SEGMENTS) return { kind: "failed", reason: "failed", deletion };
  return { kind: "done", imported: { segments, turns }, processors, deletion };
}

export type ImportOutcome = "imported" | "revoked" | "changed" | "failed";

// Adds the cloud transcript as a new revision through the local store, inside the
// session's commit, only while the grant is still current and the draft is unchanged.
// Earlier revisions and the recording are left as they are.
export async function importAsRevision(a: {
  grant: Grant; store: DraftStore; draftId: string; expected: number; segments: TranscriptSegment[];
  commit: <T>(write: (profileId: string) => Promise<T>) => Promise<T>;
}): Promise<ImportOutcome> {
  if (!stillValid(a.grant)) return "revoked";
  try {
    await a.commit((profileId) => {
      if (!stillValid(a.grant) || profileId !== a.grant.profileId) throw new StaleImport();
      return a.store.addRevision(profileId, a.draftId, a.expected, a.segments);
    });
    return "imported";
  } catch (e) {
    if (e instanceof StaleImport) return "revoked";
    return e instanceof DraftConflict ? "changed" : "failed";
  }
}

class StaleImport extends Error {}
