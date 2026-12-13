import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { attachVisitLifecycle, findUnfinished, markInterrupted, recordedMs, timeline } from "../lib/consultation/visitRecovery";
import { VisitCapture } from "../lib/consultation/visitCapture";
import { openDb } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { VisitAudioRepository, type VisitRecording } from "../lib/db/visitAudio";
import { seedTwo } from "./helpers/twoProfiles";

describe("visit lifecycle", () => {
  it("pauses on interruption, never resumes, and removes every listener", () => {
    const track = new EventTarget();
    const cap = Object.create(VisitCapture.prototype) as VisitCapture;
    cap.liveTracks = () => [track as MediaStreamTrack];
    cap.pause = vi.fn(async () => {});
    cap.start = vi.fn(async () => {});
    cap.resume = vi.fn(async () => {});
    const win = new EventTarget();
    const doc = Object.assign(new EventTarget(), { visibilityState: "hidden" });
    const detach = attachVisitLifecycle(cap, win, doc);
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(cap.pause).toHaveBeenCalledWith("backgrounded");
    expect(cap.pause).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    track.dispatchEvent(new Event("mute"));
    track.dispatchEvent(new Event("ended"));
    win.dispatchEvent(new Event("pagehide"));
    expect(vi.mocked(cap.pause).mock.calls).toEqual([["backgrounded"], ["interrupted"], ["mic_lost"], ["crashed"]]);
    expect(cap.start).not.toHaveBeenCalled();
    expect(cap.resume).not.toHaveBeenCalled();
    detach();
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    track.dispatchEvent(new Event("mute"));
    track.dispatchEvent(new Event("ended"));
    win.dispatchEvent(new Event("pagehide"));
    expect(cap.pause).toHaveBeenCalledTimes(4);
  });
});

async function setup() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [first, second] = await seedTwo(profiles);
  await profiles.setActive(first.id);
  const repo = new VisitAudioRepository(db);
  const create = () => repo.create(first.id, "en-IN", new Date().toISOString());
  return { db, profiles, first, second, repo, create };
}

describe("visit recovery", () => {
  it("finds only unfinished recordings for the profile that are not live", async () => {
    const { profiles, first, second, repo, create } = await setup();
    const unfinished = await create();
    const live = await create();
    const stopped = await create();
    await repo.setState(first.id, stopped.id, "stopped");
    await profiles.setActive(second.id);
    await repo.create(second.id, "en-IN", new Date().toISOString());
    expect((await findUnfinished(repo, first.id, new Set([live.id]))).map((r) => r.id)).toEqual([unfinished.id]);
  });

  it("marks capturing interrupted once with an unknown crash gap at the last part end", async () => {
    const { first, repo, create } = await setup();
    const rec = await create();
    await repo.startPart(first.id, rec.id, "audio/webm", 90000);
    await repo.appendChunk(first.id, rec.id, 0, 0, new Blob(["audio"]), 30000);
    const result = await markInterrupted(repo, first.id, rec.id);
    expect(result.state).toBe("interrupted");
    expect(result.gaps).toEqual([{ atMs: 120000, durationMs: null, reason: "crashed" }]);
    expect((await markInterrupted(repo, first.id, rec.id)).gaps).toEqual(result.gaps);
  });

  it("serializes competing recovery attempts without another gap or updated stamp", async () => {
    const { first, repo, create } = await setup();
    const rec = await create();
    const [firstResult, secondResult] = await Promise.all([
      markInterrupted(repo, first.id, rec.id), markInterrupted(repo, first.id, rec.id),
    ]);
    expect(firstResult).toEqual(secondResult);
    expect(firstResult.gaps).toEqual([{ atMs: 0, durationMs: null, reason: "crashed" }]);
    expect(await repo.get(first.id, rec.id)).toEqual(firstResult);
  });

  it.each(["paused", "stopped", "interrupted"] as const)("never rewrites %s", async state => {
    const { first, repo, create } = await setup();
    const rec = await create();
    const saved = await repo.setState(first.id, rec.id, state);
    expect(await markInterrupted(repo, first.id, rec.id)).toEqual(saved);
    expect(await repo.get(first.id, rec.id)).toEqual(saved);
  });

  it("refuses an inactive profile or another profile's recording", async () => {
    const { first, second, profiles, repo, create } = await setup();
    const rec = await create();
    await profiles.setActive(second.id);
    await expect(markInterrupted(repo, first.id, rec.id)).rejects.toMatchObject({ code: "not_active" });
    await expect(markInterrupted(repo, second.id, rec.id)).rejects.toMatchObject({ code: "not_found" });
    expect(await repo.get(first.id, rec.id)).toEqual(rec);
  });

  it("leaves neither a state change nor a gap if the write aborts", async () => {
    const { db, first, repo, create } = await setup();
    const rec = await create();
    const transaction = db.transaction.bind(db);
    const spy = vi.spyOn(db, "transaction").mockImplementationOnce((...args) => {
      const tx = transaction(...args);
      const store = tx.objectStore("visitRecordings");
      const put = store.put.bind(store);
      vi.spyOn(store, "put").mockImplementationOnce((...params) => {
        const request = put(...params);
        request.addEventListener("success", () => tx.abort());
        return request;
      });
      return tx;
    });
    try {
      await expect(markInterrupted(repo, first.id, rec.id)).rejects.toThrow();
    } finally {
      spy.mockRestore();
    }
    expect(await repo.get(first.id, rec.id)).toEqual(rec);
  });

  it("orders audio and gaps and sums only recorded audio", () => {
    const rec = { parts: [
      { part: 0, offsetMs: 0, durationMs: 60000 },
      { part: 1, offsetMs: 90000, durationMs: 30000 },
    ], gaps: [{ atMs: 60000, durationMs: 30000, reason: "interrupted" }] } as VisitRecording;
    expect(timeline(rec)).toEqual([
      { kind: "audio", part: 0, startMs: 0, endMs: 60000 },
      { kind: "gap", startMs: 60000, endMs: 90000, reason: "interrupted" },
      { kind: "audio", part: 1, startMs: 90000, endMs: 120000 },
    ]);
    expect(recordedMs(rec)).toBe(90000);
  });
});
