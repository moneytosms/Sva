import { IDBFactory } from "fake-indexeddb";
import { expect, it, vi } from "vitest";
import { MemoryDraftStore } from "../lib/consultation/memoryStore";
import { transcribeVisit } from "../lib/consultation/transcribeVisit";
import { openDb } from "../lib/db/idb";
import { ProfileRepository } from "../lib/db/profiles";
import { VisitAudioRepository } from "../lib/db/visitAudio";
import { createFakeSpeech, MAX_UTTERANCE_SAMPLES, type LocalTranscript } from "../lib/platform/speech";
import { SessionManager } from "../lib/session/session";
import { seedTwo } from "./helpers/twoProfiles";

async function setup() {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [first, second] = await seedTwo(profiles);
  const profileId = first.id;
  await profiles.setActive(profileId);
  const manager = new SessionManager(profileId);
  const repo = new VisitAudioRepository(db);
  const { id: recordingId } = await repo.create(profileId, "en-IN", "2026-12-01T10:00:00.000Z");
  for (const [offset, duration] of [[0, 120000], [120000, 60000]]) {
    const part = await repo.startPart(profileId, recordingId, "audio/webm", offset);
    await repo.appendChunk(profileId, recordingId, part, 0, new Blob([String(duration)]), duration);
  }
  await repo.setState(profileId, recordingId, "stopped");
  const transcripts = Array.from({ length: 8 }, (_, i): LocalTranscript => {
    const startMs = i === 4 ? 7800 : i === 5 ? 0 : 2000;
    const text = "word" + i;
    return { text, words: [{ text, startMs, endMs: startMs + 200 }], locale: "en-IN", uncertain: i === 5 };
  });
  const speech = createFakeSpeech({ transcripts });
  const args = {
    repo, drafts: new MemoryDraftStore(), profileId, recordingId, speech,
    session: manager.current(), isCurrent: manager.isCurrent.bind(manager),
    decode: vi.fn(async (blob: Blob) => new Int16Array(Number(await blob.text()) * 16)),
    onProgress: vi.fn(),
  };
  return { args, switchProfile: () => manager.switchTo(second.id) };
}

it("aligns parts, links uncertainty and leaves failed windows unheard without network access", async () => {
  const { args } = await setup();
  const { repo, drafts, profileId, recordingId, speech } = args;
  const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected network"));
  try {
    const original = speech.transcribe;
    let index = 0;
    const calls = vi.spyOn(speech, "transcribe").mockImplementation(async (...params) => {
      const result = await original(...params);
      if (index++ === 1) throw new Error("failed");
      return result;
    });
    const { consultationId, uncertainSegmentIds, unheardMs } = await transcribeVisit(args);
    expect(unheardMs).toBe(28000);
    expect(calls.mock.calls.every(([pcm]) => pcm.length <= MAX_UTTERANCE_SAMPLES)).toBe(true);
    expect(args.decode).toHaveBeenCalledTimes(2);
    expect(args.onProgress).toHaveBeenLastCalledWith(8, 8);
    const [{ segments }] = await drafts.revisions(profileId, consultationId);
    expect(segments.map(s => s.text)).toEqual(["word0", "word2", "word3", "word4", "word5", "word6", "word7"]);
    expect(segments.every(s => s.speaker === "unknown" && s.attributionSource === "none")).toBe(true);
    expect(segments[3].endMs).toBe(120000);
    expect(segments[4].startMs).toBe(120000);
    expect(uncertainSegmentIds).toEqual([segments[4].id]);
    expect((await repo.get(profileId, recordingId))?.transcript).toEqual({ consultationId, uncertainSegmentIds });
    expect(fetchSpy).not.toHaveBeenCalled();
  } finally {
    fetchSpy.mockRestore();
  }
});

it("drops stale work even when the switch occurs on the last window", async () => {
  const { args, switchProfile } = await setup();
  await expect(transcribeVisit({ ...args, onProgress: (n, total) => {
    if (n === total) switchProfile();
  } })).rejects.toMatchObject({ code: "stale" });
  expect(await args.drafts.list(args.profileId)).toEqual([]);
});

it("refuses deleted audio before decoding", async () => {
  const { args } = await setup();
  await args.repo.removeAudio(args.profileId, args.recordingId);
  await expect(transcribeVisit(args)).rejects.toMatchObject({ code: "audio_deleted" });
  expect(args.decode).not.toHaveBeenCalled();
});

it("never saves text without timed words, and does not truncate overlong drafts", async () => {
  const { args } = await setup();
  const speech = vi.spyOn(args.speech, "transcribe").mockResolvedValue({
    text: "not timed", words: [], locale: "en-IN", uncertain: false,
  });
  await expect(transcribeVisit(args)).rejects.toMatchObject({ code: "empty" });
  // Each of the first four windows contributes 80 segments split by the character cap.
  speech.mockImplementation(async pcm => ({
    text: "", locale: "en-IN", uncertain: false,
    words: Array.from({ length: Math.min(80, Math.floor(pcm.length / 4800)) }, (_, i) => ({
      text: "x".repeat(2600), startMs: i * 300, endMs: i * 300 + 100,
    })),
  }));
  await expect(transcribeVisit(args)).rejects.toMatchObject({ code: "too_many_segments" });
  expect(await args.drafts.list(args.profileId)).toEqual([]);
});
