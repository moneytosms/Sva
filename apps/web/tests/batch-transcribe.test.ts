import { readFileSync } from "node:fs";
import type { TranscriptSegment } from "@sva/contracts";
import { createElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CloudTranscribePanel, type CloudState, sourceRecording, visibleCloudResult } from "@/components/consultation/CloudTranscribePanel";
import { grant, revokeAll } from "@/lib/consent/grants";
import {
  batchRouteKey, cancelJob, importAsRevision, startJob, toImported, transcribeRecording,
} from "@/lib/consultation/batchTranscribe";
import { MemoryDraftStore } from "@/lib/consultation/memoryStore";
import type { ConsultationDraft, DraftStore } from "@/lib/consultation/model";
import { newSegment } from "@/lib/consultation/segments";
import type { VisitRecording } from "@/lib/db/visitAudio";
import { createT } from "@/lib/i18n/t";
import { setCurrentMode } from "@/lib/processing/mode";
import type { Session } from "@/lib/session/session";

// Drive the panel without a DOM: its two state values and the preview sheet's buttons are captured.
const ui = vi.hoisted(() => ({
  state: { kind: "idle" } as unknown,
  recording: null as unknown,
  notNow: () => {},
  send: () => {},
}));
vi.mock("@/components/ui/Sheet", () => ({
  Sheet: ({ children }: { children: ReactNode }) => {
    const actions = (children as ReactElement[]).at(-1) as ReactElement<{ children: ReactElement<{ onClick: () => void }>[] }>;
    ui.notNow = actions.props.children[0].props.onClick;
    ui.send = actions.props.children[1].props.onClick;
    return children;
  },
}));
vi.mock("react", async (orig) => ({
  ...(await orig<typeof import("react")>()),
  useState: (init: unknown) => init === null
    ? [ui.recording, (v: unknown) => { ui.recording = v; }]
    : [ui.state, (v: unknown) => { ui.state = v; }],
  useSyncExternalStore: (_s: unknown, get: () => unknown) => get(),
}));
vi.mock("@/components/ProfileProvider", () => ({
  useProfiles: () => ({ session: { commit: (_s: unknown, write: (pid: string) => Promise<unknown>) => write("a") } }),
}));
vi.mock("@/lib/i18n/context", () => ({ useT: () => createT("en-IN") }));
vi.mock("@/components/consultation/VisitRecordings", () => ({
  clock: () => "12:00",
  visitLength: () => 720000,
  useVisitRepo: () => ({ list: async () => [], partBlob: async () => new Blob(["synthetic"], { type: "audio/webm" }) }),
}));

const route = { routeId: crypto.randomUUID(), version: 2 };
const processors = [{ name: "Example Speech", role: "model_provider", region: null }];
const catalogueRoute = {
  ...route, capability: "stt_long", label: "Example batch", processors, locales: ["en-IN"],
  maxPayloadBytes: 1_000_000, timeoutMs: 20000, retention: "temporary", training: "no", availability: "available",
};
const handle = "handle_synthetic.0123456789abcdef";
const created = { schemaVersion: "1.0", jobHandle: handle, expiresAt: "2026-12-14T05:00:00Z", meta: { ...route, routeVersion: route.version, routeId: route.routeId, processingPlace: "external", processors } };
delete (created.meta as Record<string, unknown>).version;
const seg = (text: string, startMs: number) => ({ id: crypto.randomUUID(), text, startMs, endMs: startMs + 1000, speaker: "unknown", attributionSource: "none" });
const providerSegments = [seg("Please sit down.", 0), seg("Take examplamine 5 mg.", 1000), seg("Every day?", 2000), seg("Yes, after food.", 3000)];
const done = {
  schemaVersion: "1.0", state: "done",
  transcript: { schemaVersion: "1.0", requestId: crypto.randomUUID(), source: "cloud", localeDetected: "en-IN", durationMs: 4000, segments: providerSegments, warnings: [] },
  turns: [
    { segmentId: providerSegments[0].id, turn: 0 }, { segmentId: providerSegments[1].id, turn: 0 },
    { segmentId: providerSegments[2].id, turn: 1 }, { segmentId: providerSegments[3].id, turn: 2 },
  ],
  deletion: "not_supported",
};
const running = { schemaVersion: "1.0", state: "running", transcript: null, turns: [], deletion: "unknown" };
const batchGrant = (profileId = "a") => grant({ profileId, feature: "consultation_stt", route: batchRouteKey(route), noticeVersion: 1 });
const json = (body: unknown, status = 200) => Response.json(body, { status });

// A fake service: POST creates the job, GET answers from `statuses`, DELETE answers `deleted`.
function service(statuses: unknown[], deleted: [unknown, number] = [{ deletion: "not_supported" }, 501], create: [unknown, number] = [created, 202]) {
  const calls: { method: string; url: string; body?: BodyInit | null }[] = [];
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    const method = init?.method ?? "GET";
    calls.push({ method, url: String(input), body: init?.body });
    if (method === "POST") return json(...create);
    if (method === "DELETE") return json(...deleted);
    return json(statuses.shift() ?? running);
  });
  return { fetcher, calls };
}

const parts = [{ blob: async () => new Blob(["synthetic"], { type: "audio/webm" }), offsetMs: 0 }];
const run = (fetcher: typeof fetch, opts: { cancel?: AbortController; signal?: AbortSignal; sleep?: () => Promise<void>; g?: ReturnType<typeof batchGrant> | null } = {}) =>
  transcribeRecording({
    parts, grant: opts.g === undefined ? batchGrant() : opts.g, route, locale: "en-IN", sessionId: crypto.randomUUID(),
    signal: opts.signal ?? new AbortController().signal, cancel: (opts.cancel ?? new AbortController()).signal,
    onProgress: () => {}, fetcher, sleep: opts.sleep ?? (async () => {}), intervalMs: 0,
  });

beforeEach(() => setCurrentMode("connected"));
afterEach(() => {
  revokeAll();
  ui.state = { kind: "idle" };
  ui.recording = null;
});

describe("batch transcription client", () => {
  it("uploads nothing without a current grant for this route version", async () => {
    const { fetcher } = service([]);
    const live = grant({ profileId: "a", feature: "consultation_stt", route: "sarvam", noticeVersion: 1 });
    for (const g of [null, live]) {
      expect(await startJob(new Blob(["x"]), g, route, new AbortController().signal, { locale: "en-IN", sessionId: crypto.randomUUID(), fetcher })).toEqual({ kind: "no_grant" });
    }
    expect(await run(fetcher, { g: null })).toEqual({ kind: "no_grant" });
    expect(await startJob(new Blob(["x"]), batchGrant(), { ...route, version: 3 }, new AbortController().signal, { locale: "en-IN", sessionId: crypto.randomUUID(), fetcher })).toEqual({ kind: "no_grant" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("sends the audio with its consent binding and imports speakers as unknown, one paragraph per turn", async () => {
    const g = batchGrant();
    const { fetcher, calls } = service([running, done]);
    const out = await run(fetcher, { g });
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "GET"]);
    expect(calls[0].url).toBe("/api/transcribe/jobs");
    expect(calls[1].url).toBe(`/api/transcribe/jobs/${handle}`);
    const meta = JSON.parse(String((calls[0].body as FormData).get("metadata")));
    expect(meta).toMatchObject({
      purpose: "consultation", processing: "cloud", externalProcessingConsent: true, participantAttestation: true,
      binding: { grantId: g.id, feature: "consultation_stt", noticeVersion: 1, routeId: route.routeId, routeVersion: 2 },
    });
    expect(out.kind).toBe("done");
    if (out.kind !== "done") return;
    expect(out.imported.segments.map((s) => s.text)).toEqual(["Please sit down. Take examplamine 5 mg.", "Every day?", "Yes, after food."]);
    expect(out.imported.turns).toEqual([0, 1, 2]);
    expect(out.imported.segments.every((s) => s.speaker === "unknown" && s.attributionSource === "none")).toBe(true);
    expect(out.imported.segments[0]).toMatchObject({ startMs: 0, endMs: 2000 });
    expect(out.processors).toEqual(["Example Speech"]);
    expect(out.deletion).toBe("not_supported");
    // Later parts keep their place in the visit.
    expect(toImported(done as never, 60_000).segments[1].startMs).toBe(62_000);
  });

  it("stops polling, asks to stop the job and discards the result when the grant is turned off mid-job", async () => {
    const { fetcher, calls } = service([running, done]);
    let polls = 0;
    const out = await run(fetcher, { sleep: async () => { if (++polls === 2) revokeAll(); } });
    expect(out).toEqual({ kind: "revoked", deletion: "not_supported" });
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "DELETE"]);
  });

  it("drops the job on a profile switch", async () => {
    const session = new AbortController();
    const { fetcher, calls } = service([running, done]);
    const out = await run(fetcher, { signal: session.signal, sleep: async () => session.abort("profile_switch") });
    expect(out.kind).toBe("revoked");
    expect(calls.map((c) => c.method)).toEqual(["POST", "DELETE"]);
  });

  it("Cancel calls DELETE and reports what the service said, never more", async () => {
    const cancel = new AbortController();
    const { fetcher, calls } = service([running]);
    const out = await run(fetcher, { cancel, sleep: async () => cancel.abort() });
    expect(out).toEqual({ kind: "cancelled", deletion: "not_supported" });
    expect(calls.at(-1)).toMatchObject({ method: "DELETE", url: `/api/transcribe/jobs/${handle}` });
    const stopped = service([], [{ schemaVersion: "1.0", state: "cancelled", transcript: null, turns: [], deletion: "requested" }, 200]);
    expect(await cancelJob(handle, stopped.fetcher)).toEqual({ stopped: true, deletion: "requested" });
    const broken = vi.fn<typeof fetch>(async () => { throw new Error("offline"); });
    expect(await cancelJob(handle, broken)).toEqual({ stopped: false, deletion: "unknown" });
  });

  it("treats a refused job as unavailable, with no poll and no import", async () => {
    const { fetcher, calls } = service([], undefined, [{ requestId: crypto.randomUUID(), error: { code: "CONSENT_REQUIRED", message: "x", retryable: false } }, 403]);
    expect(await run(fetcher)).toEqual({ kind: "failed", reason: "unavailable", deletion: null });
    expect(calls.map((c) => c.method)).toEqual(["POST"]);
    const large = service([], undefined, [{ error: { code: "AUDIO_TOO_LONG" } }, 413]);
    expect(await run(large.fetcher)).toMatchObject({ kind: "failed", reason: "too_large" });
  });

  it("refuses a job created for another route", async () => {
    const other = { ...created, meta: { ...created.meta, routeVersion: 9 } };
    const { fetcher } = service([], undefined, [other, 202]);
    expect(await run(fetcher)).toMatchObject({ kind: "failed", reason: "failed" });
  });
});

describe("import", () => {
  const segments: TranscriptSegment[] = [newSegment("Take examplamine 5 mg every day.")];
  const commit = <T,>(write: (pid: string) => Promise<T>) => write("a");

  it("adds a new revision and keeps the previous one", async () => {
    const store = new MemoryDraftStore();
    const profileId = crypto.randomUUID();
    const { draft } = await store.create({ profileId, source: "local", fixtureId: null, locale: "en-IN", segments: [newSegment("Original words.")] });
    const g = batchGrant(profileId);
    const out = await importAsRevision({ grant: g, store, draftId: draft.id, expected: 1, segments, commit: (w) => w(profileId) });
    expect(out).toBe("imported");
    const revs = await store.revisions(profileId, draft.id);
    expect(revs.map((r) => r.revision)).toEqual([1, 2]);
    expect(revs[0].segments[0].text).toBe("Original words.");
    expect(revs[1].segments[0].text).toBe("Take examplamine 5 mg every day.");
    // The transcript changed since the job started: nothing is added.
    expect(await importAsRevision({ grant: g, store, draftId: draft.id, expected: 1, segments, commit: (w) => w(profileId) })).toBe("changed");
  });

  it("adds nothing once the grant is gone or the profile changed", async () => {
    const store = { addRevision: vi.fn() } as unknown as DraftStore;
    const g = batchGrant();
    expect(await importAsRevision({ grant: g, store, draftId: "d", expected: 1, segments, commit: (w) => w("someone-else") })).toBe("revoked");
    revokeAll();
    expect(await importAsRevision({ grant: g, store, draftId: "d", expected: 1, segments, commit })).toBe("revoked");
    expect(store.addRevision).not.toHaveBeenCalled();
  });

  it("goes through the session's commit and never touches records directly", () => {
    for (const file of ["../lib/consultation/batchTranscribe.ts", "../components/consultation/CloudTranscribePanel.tsx"]) {
      const src = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(src).not.toMatch(/lib\/db\/(?!visitAudio|profiles)|console\./);
    }
    const panel = readFileSync(new URL("../components/consultation/CloudTranscribePanel.tsx", import.meta.url), "utf8");
    expect(panel).toContain("commit: (write) => manager.commit(session, write)");
  });
});

describe("visit panel", () => {
  const draft = { id: crypto.randomUUID(), profileId: "a", latestRevision: 1, locale: "en-IN" } as unknown as ConsultationDraft;
  const recording = {
    id: crypto.randomUUID(), profileId: "a", locale: "en-IN", transcript: { consultationId: draft.id, uncertainSegmentIds: [] }, audioDeleted: false,
    parts: [{ part: 0, offsetMs: 0, durationMs: 720000, mimeType: "audio/webm", bytes: 100 }], gaps: [],
  } as unknown as VisitRecording;
  const session = { id: crypto.randomUUID(), profileId: "a", signal: new AbortController().signal } as unknown as Session;
  const panel = () => renderToStaticMarkup(createElement(CloudTranscribePanel, {
    store: new MemoryDraftStore(), draft, profileId: "a", session, isCurrent: () => true, onImported: () => {},
  }));
  const network = vi.fn<typeof fetch>();
  beforeEach(() => {
    network.mockReset();
    vi.stubGlobal("fetch", network);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("finds only this transcript's recording while its audio is kept", () => {
    expect(sourceRecording([recording], draft.id)).toBe(recording);
    expect(sourceRecording([{ ...recording, audioDeleted: true }], draft.id)).toBeNull();
    expect(sourceRecording([recording], crypto.randomUUID())).toBeNull();
  });

  it("is hidden without a batch grant, including a live-recording grant", () => {
    ui.recording = recording;
    expect(panel()).toBe("");
    grant({ profileId: "a", feature: "consultation_stt", route: "sarvam", noticeVersion: 1 });
    expect(panel()).toBe("");
    batchGrant();
    ui.recording = null;
    expect(panel()).toBe("");
  });

  it("previews recipient, storage and deletion support, with no upload before Send", () => {
    batchGrant();
    ui.recording = recording;
    expect(panel()).toContain("Preview what would be sent");
    ui.state = { kind: "preview", route: catalogueRoute };
    const out = panel();
    for (const text of ["External provider", "Example Speech", "The visit recording, 12:00 long", "short time", "may not let Sva cancel or delete", "keeps no copy"]) {
      expect(out).toContain(text);
    }
    ui.notNow();
    expect(ui.state).toEqual({ kind: "idle" });
    expect(network).not.toHaveBeenCalled();
  });

  it("shows a result only for the same grant and transcript version, with turn markers", () => {
    const g = batchGrant();
    ui.recording = recording;
    const imported = toImported(done as never, 0);
    const result: CloudState = { kind: "result", grantId: g.id, expected: 1, imported, processors: ["Example Speech"], deletion: "not_supported" };
    expect(visibleCloudResult(result, g, 1)).toBe(result);
    expect(visibleCloudResult(result, g, 2)).toBeNull();
    expect(visibleCloudResult(result, batchGrant(), 1)).toBeNull();
    const replaced = batchGrant();
    const current = batchGrant();
    ui.state = { ...result, grantId: replaced.id };
    expect(panel()).not.toContain("Add as a new version");
    ui.state = { ...result, grantId: current.id };
    const out = panel();
    expect(out).toContain("Transcript from Example Speech");
    expect(out).toContain("Turn 1");
    expect(out).toContain("Turn 3");
    expect(out).toContain("cannot delete the job");
    expect(out).toContain("Add as a new version");
  });

  it("is mounted once in the visit review", () => {
    const workspace = readFileSync(new URL("../components/consultation/ConsultationWorkspace.tsx", import.meta.url), "utf8");
    expect(workspace.match(/<CloudTranscribePanel /g)).toHaveLength(1);
  });
});
