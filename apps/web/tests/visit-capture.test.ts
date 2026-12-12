import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { BYTES_PER_MINUTE, MIN_FREE_BYTES, PART_MS, VisitCapture, type VisitDeps } from "../lib/consultation/visitCapture";
import { openDb, request, transact } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { CHUNK_MS, VISIT_LIMIT_MS, VisitAudioRepository } from "../lib/db/visitAudio";
import { SessionManager } from "../lib/session/session";
import type { RecorderLike } from "../lib/voice/recorder";
import { seedTwo } from "./helpers/twoProfiles";

const MIME = "audio/webm;codecs=opus";
const GB = 1024 * 1024 * 1024;

class FakeRecorder implements RecorderLike {
  state: "inactive" | "recording" | "paused" = "inactive";
  ondataavailable: RecorderLike["ondataavailable"] = null;
  onstop: RecorderLike["onstop"] = null;
  onerror: RecorderLike["onerror"] = null;
  constructor(readonly mimeType: string) {}
  start() {
    this.state = "recording";
  }
  pause() {
    this.state = "paused";
  }
  resume() {
    this.state = "recording";
  }
  // Like a real recorder, stopping flushes the tail as one last chunk.
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["tail"], { type: this.mimeType }) } as BlobEvent);
    this.onstop?.(new Event("stop"));
  }
}

const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};

async function setup(opts: { estimate?: VisitDeps["estimate"]; media?: () => Promise<MediaStream> } = {}) {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [meera] = await seedTwo(profiles);
  await profiles.setActive(meera.id);
  const repo = new VisitAudioRepository(db);
  const m = new SessionManager(meera.id);
  let t = 0;
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
  const stream = { getTracks: () => tracks } as unknown as MediaStream;
  const recorders: FakeRecorder[] = [];
  const deps: VisitDeps = {
    getUserMedia: vi.fn(opts.media ?? (async () => stream)),
    createRecorder: vi.fn(() => {
      const r = new FakeRecorder(MIME);
      recorders.push(r);
      return r;
    }),
    estimate: vi.fn(opts.estimate ?? (async () => ({ usage: 0, quota: 10 * GB }))),
    now: () => t,
    repo,
  };
  const cap = new VisitCapture(m.current(), (s) => m.isCurrent(s), meera.id, "en-IN", deps);
  const advance = (ms: number) => {
    t += ms;
  };
  // One timeslice of audio: advance the clock first so the chunk carries its duration.
  const slice = (text = "x") => {
    advance(CHUNK_MS);
    recorders[recorders.length - 1].ondataavailable?.({ data: new Blob([text], { type: MIME }) } as BlobEvent);
  };
  const tracksStopped = () => tracks.every((x) => x.stop.mock.calls.length > 0);
  const begin = async () => {
    cap.attest(true);
    await cap.start();
  };
  return { m, cap, repo, db, deps, recorders, tracks, tracksStopped, begin, slice, advance, meera: meera.id };
}

describe("VisitCapture consent and space (#305)", () => {
  it("never requests the microphone before attest(true)", async () => {
    const { cap, deps } = await setup();
    await cap.start();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    expect(cap.snapshot()).toMatchObject({ phase: "error", failure: "not_attested" });
    cap.attest(true);
    cap.attest(false);
    await cap.start();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
  });

  it("refuses no_space below the minimum and never requests the microphone", async () => {
    const { cap, deps, repo, meera } = await setup({
      estimate: async () => ({ usage: 10 * GB - (MIN_FREE_BYTES - 1), quota: 10 * GB }),
    });
    cap.attest(true);
    await cap.start();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    expect(cap.snapshot()).toMatchObject({ phase: "error", failure: "no_space", recordingId: null });
    expect(await repo.list(meera)).toEqual([]);
  });

  it("pauses with gap reason low_storage when free space drops below the minimum mid-capture", async () => {
    let calls = 0;
    const { cap, slice, begin } = await setup({
      estimate: async () => {
        calls += 1;
        return calls === 1 ? { usage: 0, quota: 10 * GB } : { usage: 10 * GB - MIN_FREE_BYTES + 1, quota: 10 * GB };
      },
    });
    await begin();
    for (let i = 0; i < 12; i++) slice();
    await flush();
    expect(cap.snapshot()).toMatchObject({ phase: "paused", lastGap: "low_storage", failure: "no_space" });
  });

  it("reports minutes left from free space above the minimum", async () => {
    const { cap, begin } = await setup({
      estimate: async () => ({ usage: 0, quota: MIN_FREE_BYTES + BYTES_PER_MINUTE * 7 + 10 }),
    });
    await begin();
    expect(cap.snapshot()).toMatchObject({ phase: "recording", minutesLeft: 7 });
  });

  it("withdraws consent for a participant joining before the capture starts", async () => {
    const { cap, deps } = await setup();
    cap.attest(true);
    await cap.pause("participant_joined");
    expect(cap.snapshot()).toMatchObject({ phase: "idle", attested: false, lastGap: "participant_joined" });
    await cap.start();
    expect(deps.getUserMedia).not.toHaveBeenCalled();
    expect(cap.snapshot()).toMatchObject({ phase: "error", failure: "not_attested" });
  });

  it("a participant joining while start waits for the mic ends the start without recording", async () => {
    let grant!: (s: MediaStream) => void;
    const { cap, deps, recorders, tracks, tracksStopped, repo, meera } = await setup({
      media: () => new Promise<MediaStream>((r) => (grant = r)),
    });
    cap.attest(true);
    const starting = cap.start();
    await flush();
    expect(cap.snapshot().phase).toBe("requesting");
    await cap.pause("participant_joined");
    grant({ getTracks: () => tracks } as unknown as MediaStream);
    await starting;
    await flush();
    expect(deps.createRecorder).not.toHaveBeenCalled();
    expect(recorders).toHaveLength(0);
    expect(tracksStopped()).toBe(true);
    expect(cap.snapshot()).toMatchObject({ phase: "error", failure: "not_attested", attested: false, recordingId: null, lastGap: "participant_joined" });
    expect(await repo.list(meera)).toEqual([]);
  });

  it("a participant joining during an existing pause keeps one gap with its start and total length", async () => {
    const { cap, advance, begin, repo, meera } = await setup();
    await begin();
    advance(60_000);
    await cap.pause("paused");
    advance(20_000);
    await cap.pause("participant_joined");
    expect(cap.snapshot()).toMatchObject({ phase: "paused", attested: false, lastGap: "participant_joined" });
    advance(40_000);
    await cap.resume();
    expect(cap.snapshot()).toMatchObject({ phase: "paused", failure: "not_attested" });
    cap.attest(true);
    await cap.resume();
    await cap.stop();
    const rec = await repo.get(meera, cap.snapshot().recordingId as string);
    expect(rec?.gaps).toEqual([{ atMs: 60_000, durationMs: 60_000, reason: "participant_joined" }]);
  });

  it("refuses a resume after a participant joined until everyone agrees again", async () => {
    const { cap, recorders, begin, advance } = await setup();
    await begin();
    advance(10_000);
    await cap.pause("participant_joined");
    await cap.resume();
    expect(cap.snapshot()).toMatchObject({ phase: "paused", attested: false, failure: "not_attested" });
    expect(recorders[0].state).toBe("paused");
    cap.attest(true);
    await cap.resume();
    expect(cap.snapshot().phase).toBe("recording");
  });
});

describe("VisitCapture timeline and writes (#305)", () => {
  it("writes chunks as seq 0,1,2,3 in order even when a write settles late", async () => {
    const { cap, repo, begin, slice, meera } = await setup();
    await begin();
    const id = cap.snapshot().recordingId as string;
    const original = repo.appendChunk.bind(repo);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const seen: number[] = [];
    vi.spyOn(repo, "appendChunk").mockImplementation(async (profileId, recId, part, seq, blob, dur) => {
      seen.push(seq);
      if (seq === 1) await gate;
      return original(profileId, recId, part, seq, blob, dur);
    });
    slice("a");
    slice("b");
    slice("c");
    await flush();
    release();
    await cap.stop();
    expect(seen).toEqual([0, 1, 2, 3]);
    const rec = await repo.get(meera, id);
    expect(rec?.parts[0]).toMatchObject({ part: 0, offsetMs: 0, durationMs: CHUNK_MS * 3, bytes: 3 + "tail".length });
    expect(await (await repo.partBlob(meera, id, 0)).text()).toBe("abctail");
  });

  it("keeps elapsed still while paused, and stops by itself at the visit limit", async () => {
    const { cap, recorders, advance, begin, tracksStopped, meera, repo } = await setup();
    await begin();
    advance(60_000);
    await cap.pause("paused");
    advance(300_000);
    expect(cap.snapshot()).toMatchObject({ phase: "paused", elapsedMs: 60_000 });
    await cap.resume();
    advance(VISIT_LIMIT_MS - 60_000);
    recorders[0].ondataavailable?.({ data: new Blob(["x"], { type: MIME }) } as BlobEvent);
    await flush();
    expect(cap.snapshot()).toMatchObject({ phase: "stopped", elapsedMs: VISIT_LIMIT_MS });
    expect(tracksStopped()).toBe(true);
    const rec = await repo.get(meera, cap.snapshot().recordingId as string);
    expect(rec?.state).toBe("stopped");
    expect(rec?.gaps).toEqual([{ atMs: 60_000, durationMs: 300_000, reason: "paused" }]);
  });

  it("stops every track and marks the recording interrupted when the session changes", async () => {
    const { cap, m, repo, begin, tracksStopped, meera, slice } = await setup();
    await begin();
    slice();
    const id = cap.snapshot().recordingId as string;
    m.switchTo(null);
    await flush();
    expect(tracksStopped()).toBe(true);
    expect(cap.snapshot().phase).toBe("error");
    expect((await repo.get(meera, id))?.state).toBe("interrupted");
  });

  it("discard removes the recording and every chunk", async () => {
    const { cap, repo, db, begin, slice, meera, tracksStopped } = await setup();
    await begin();
    slice();
    slice();
    const id = cap.snapshot().recordingId as string;
    await cap.discard();
    expect(tracksStopped()).toBe(true);
    expect(cap.snapshot().phase).toBe("discarded");
    expect(await repo.get(meera, id)).toBeNull();
    const chunks = await transact(db, ["visitAudioChunks"], "readonly", async (t) => request(t.objectStore("visitAudioChunks").count()));
    expect(chunks).toBe(0);
  });

  it("rotates to a new part every PART_MS with continuous offsets and no gap", async () => {
    const { cap, repo, recorders, slice, begin, meera } = await setup();
    await begin();
    const steps = (2 * PART_MS + CHUNK_MS) / CHUNK_MS;
    for (let i = 0; i < steps; i++) slice();
    await cap.stop();
    const rec = await repo.get(meera, cap.snapshot().recordingId as string);
    expect(rec?.parts.map((p) => p.offsetMs)).toEqual([0, 120_000, 240_000]);
    expect(rec?.parts.map((p) => p.durationMs)).toEqual([120_000, 120_000, CHUNK_MS]);
    expect(rec?.gaps).toEqual([]);
    expect(recorders).toHaveLength(3);
  });

  it("continues a recording as a new part at the end of the timeline", async () => {
    const first = await setup();
    await first.begin();
    first.slice();
    first.slice();
    await first.cap.stop();
    const id = first.cap.snapshot().recordingId as string;
    const before = await first.repo.get(first.meera, id);
    const endOfPart0 = (before?.parts[0].offsetMs ?? 0) + (before?.parts[0].durationMs ?? 0);
    expect(endOfPart0).toBe(CHUNK_MS * 2);

    const next = new VisitCapture(new SessionManager(first.meera).current(), () => true, first.meera, "en-IN", first.deps);
    next.attest(true);
    await next.start(id);
    expect(next.snapshot()).toMatchObject({ phase: "recording", recordingId: id });
    await next.stop();
    const after = await first.repo.get(first.meera, id);
    expect(after?.parts.map((p) => p.offsetMs)).toEqual([0, endOfPart0]);
    expect(after?.state).toBe("stopped");
    expect(after?.consentAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});

