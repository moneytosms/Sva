import { describe, expect, it, vi } from "vitest";
import { activeGrant } from "@/lib/consent/grants";
import { createConsultationTools, createSampleDraft, type VisitDeps, type VisitEnv } from "./agentTools";
import { MemoryDraftStore } from "./memoryStore";

const transcript = () => Response.json({
  schemaVersion: "1.0", requestId: crypto.randomUUID(), source: "local", localeDetected: "en-IN", durationMs: 5000, warnings: [],
  segments: [{ id: crypto.randomUUID(), text: "Take Ibuprofen 400 mg twice a day", startMs: null, endMs: null, speaker: "unknown", attributionSource: "none" }],
});

function setup(over: Partial<VisitDeps> = {}) {
  const profileId = crypto.randomUUID();
  const session = new AbortController();
  const drafts = new MemoryDraftStore();
  const recorder = {
    mimeType: "audio/webm", state: "inactive",
    ondataavailable: null as ((e: { data: Blob }) => void) | null,
    onstop: null as (() => void) | null,
    start() { this.state = "recording"; },
    stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["audio"]) }); this.onstop?.(); },
  };
  const deps: VisitDeps = {
    connected: async () => true,
    batchRoute: async () => null,
    getUserMedia: vi.fn(async () => ({ getTracks: () => [] }) as unknown as MediaStream),
    createRecorder: () => recorder,
    fetcher: vi.fn(async () => transcript()) as unknown as typeof fetch,
    suggest: vi.fn(async () => ({ suggestions: [], dropped: 0, skipped: [], place: "device" as const })),
    ...over,
  };
  const env: VisitEnv = {
    profileId, locale: "en-IN", timezone: "Asia/Kolkata", signal: session.signal, drafts,
    commit: (write) => write(profileId),
  };
  return { tools: createConsultationTools(deps), deps, env, drafts, session, profileId };
}

const yes = async () => true;
const no = async () => false;

describe("consultation voice tools", () => {
  it("records nothing when consent is refused", async () => {
    const { tools, env, deps } = setup();
    const out = await tools.start(env, no);
    expect(out.forModel.refused).toBe(true);
    expect(out.say).toContain("type");
    expect(deps.getUserMedia).not.toHaveBeenCalled();
  });

  it("handles everything heard while recording, saves a draft and reuses it for the same audio", async () => {
    const { tools, env, deps, drafts, profileId } = setup();
    expect((await tools.start(env, yes)).forModel.recording).toBe(true);
    expect(tools.rule("take it after food")?.name).toBe("start_consultation");
    expect(tools.rule("we re done")?.name).toBe("stop_consultation");
    const out = await tools.stop(env);
    expect(out.card?.kind).toBe("transcript");
    expect(tools.rule("take it after food")).toBeNull();
    expect(activeGrant(profileId, "consultation_stt")).toBeNull();

    await tools.start(env, yes);
    await tools.stop(env);
    expect(deps.fetcher).toHaveBeenCalledTimes(1);
    expect(await drafts.list(profileId)).toHaveLength(1);
  });

  it("offers the sample when transcription fails, and labels it", async () => {
    const { tools, env } = setup({ fetcher: vi.fn(async () => new Response("", { status: 503 })) as unknown as typeof fetch });
    await tools.start(env, yes);
    expect((await tools.stop(env)).forModel.fallback).toBe("sample");
    const sample = await tools.sample(env);
    expect(sample.forModel.sample).toBe(true);
    expect(sample.card?.sample).toBe(true);
  });

  it("says it needs the server on device only, keeping the sample", async () => {
    const { tools, env, deps } = setup({ connected: async () => false });
    const out = await tools.start(env, yes);
    expect(out).toMatchObject({ unavailable: "device_only", card: { kind: "sample_offer" } });
    expect(deps.fetcher).not.toHaveBeenCalled();
  });

  it("uses the built-in sample text on device only, without any request", async () => {
    const { env, deps } = setup({ connected: async () => false });
    expect((await createSampleDraft(env, deps))?.source).toBe("fixture");
    expect(deps.fetcher).not.toHaveBeenCalled();
  });

  it("drops a transcript that arrives after a profile switch", async () => {
    const switcher = new AbortController();
    const { tools, env, drafts, profileId } = setup({
      fetcher: vi.fn(async () => { switcher.abort(); return transcript(); }) as unknown as typeof fetch,
    });
    const scoped = { ...env, signal: switcher.signal };
    await tools.start(scoped, yes);
    expect((await tools.stop(scoped)).forModel.error).toBe("profile_changed");
    expect(await drafts.list(profileId)).toHaveLength(0);
  });
});
