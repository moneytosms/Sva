import { describe, expect, it, vi } from "vitest";
import { activeGrant, revokeAll } from "@/lib/consent/grants";
import { SessionManager } from "@/lib/session/session";
import { createConsultationTools, spokenAnswer, type VisitContext, type VisitDeps } from "./agentTools";
import { MemoryDraftStore } from "./memoryStore";

const route = { routeId: "batch", version: 1 };
const done = {
  kind: "done" as const, processors: ["Sarvam"], deletion: "requested" as const,
  imported: { turns: [0], segments: [{ id: crypto.randomUUID(), text: "Take Ibuprofen 400 mg twice a day", startMs: null, endMs: null, speaker: "unknown" as const, attributionSource: "none" as const }] },
};

function setup(over: Partial<VisitDeps> = {}) {
  revokeAll();
  const profileId = crypto.randomUUID();
  const manager = new SessionManager(profileId);
  const drafts = new MemoryDraftStore();
  const recorder = {
    mimeType: "audio/webm", state: "inactive",
    ondataavailable: null as ((e: { data: Blob }) => void) | null,
    onstop: null as (() => void) | null,
    start() { this.state = "recording"; },
    stop() { this.state = "inactive"; this.ondataavailable?.({ data: new Blob(["audio"]) }); this.onstop?.(); },
  };
  const deps: VisitDeps = {
    batchRoute: async () => route,
    getUserMedia: vi.fn(async () => ({ getTracks: () => [] }) as unknown as MediaStream),
    createRecorder: () => recorder,
    transcribe: vi.fn(async () => done),
    suggest: vi.fn(async () => ({ suggestions: [], dropped: 0, skipped: [], place: "device" as const })),
    ...over,
  };
  const ctx = (): VisitContext => ({
    profileId, locale: "en-IN", timezone: "Asia/Kolkata", session: manager.current(),
    isCurrent: (s) => manager.isCurrent(s), drafts, commit: (s, write) => manager.commit(s, write),
  });
  return { tools: createConsultationTools(ctx, deps), deps, drafts, manager, profileId };
}

describe("consultation voice tools", () => {
  it("records nothing without a spoken yes, even if the tool is called twice", async () => {
    const { tools, deps } = setup();
    expect((await tools.tools.start_consultation()).forModel.consentNeeded).toBe(true);
    expect((await tools.tools.start_consultation()).forModel.consentNeeded).toBe(true);
    expect(deps.getUserMedia).not.toHaveBeenCalled();
  });

  it("says nothing was recorded after a no", async () => {
    const { tools, deps } = setup();
    await tools.tools.start_consultation();
    expect(tools.matchUtterance("No, not now")?.name).toBe("start_consultation");
    expect((await tools.tools.start_consultation()).forModel.refused).toBe(true);
    expect(deps.getUserMedia).not.toHaveBeenCalled();
  });

  it("records, stops on the phrase, saves a draft and reuses it for the same audio", async () => {
    const { tools, deps, drafts, profileId } = setup();
    await tools.tools.start_consultation();
    tools.matchUtterance("yes");
    expect((await tools.tools.start_consultation()).forModel.recording).toBe(true);
    expect(tools.matchUtterance("take it after food")).toBeNull();
    expect(tools.matchUtterance("Ayu, we're done")?.name).toBe("stop_consultation");
    const out = await tools.tools.stop_consultation();
    expect(out.card?.kind).toBe("transcript");
    expect(activeGrant(profileId, "consultation_stt")).toBeNull();

    await tools.tools.start_consultation();
    tools.matchUtterance("yes");
    await tools.tools.start_consultation();
    await tools.tools.stop_consultation();
    expect(deps.transcribe).toHaveBeenCalledTimes(1);
    expect(await drafts.list(profileId)).toHaveLength(1);
  });

  it("offers the sample when the service fails, and labels it", async () => {
    const { tools } = setup({ batchRoute: async () => null });
    await tools.tools.start_consultation();
    tools.matchUtterance("ok");
    expect((await tools.tools.start_consultation()).forModel.fallback).toBe("sample");
    const sample = await tools.useSample();
    expect(sample.forModel.sample).toBe(true);
    expect(sample.card?.sample).toBe(true);
  });

  it("drops a transcript that arrives after a profile switch", async () => {
    const env = setup({ transcribe: vi.fn(async () => { env.manager.switchTo(crypto.randomUUID()); return done; }) });
    await env.tools.tools.start_consultation();
    env.tools.matchUtterance("yes");
    await env.tools.tools.start_consultation();
    expect((await env.tools.tools.stop_consultation()).forModel.error).toBe("profile_changed");
    expect(await env.drafts.list(env.profileId)).toHaveLength(0);
  });

  it("does not read a long sentence or a refusal as consent", () => {
    expect(spokenAnswer("okay the doctor will be here in a minute")).toBeNull();
    expect(spokenAnswer("ok no")).toBe("no");
    expect(spokenAnswer("हाँ")).toBe("yes");
  });
});
