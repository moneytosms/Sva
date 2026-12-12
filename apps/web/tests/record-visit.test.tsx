import { IDBFactory } from "fake-indexeddb";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { agreeAndStart, DiscardConfirm, minutesFromSpace, RecordVisit, releaseCapture, VisitRecorderView, VisitSetup } from "@/components/consultation/RecordVisit";
import { loadParts, VisitRow } from "@/components/consultation/VisitRecordings";
import { MIN_FREE_BYTES, BYTES_PER_MINUTE, type VisitDeps, type VisitSnapshot } from "@/lib/consultation/visitCapture";
import { openDb } from "@/lib/db/idb";
import { ProfileRepository } from "@/lib/db/profiles";
import { CHUNK_MS, VisitAudioRepository } from "@/lib/db/visitAudio";
import { MESSAGES } from "@/lib/i18n/all";
import { LocaleProvider } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { SessionManager } from "@/lib/session/session";
import type { RecorderLike } from "@/lib/voice/recorder";
import { seedTwo } from "./helpers/twoProfiles";

const MIME = "audio/webm;codecs=opus";
const GB = 1024 * 1024 * 1024;

class FakeRecorder implements RecorderLike {
  state: "inactive" | "recording" | "paused" = "inactive";
  mimeType = MIME;
  ondataavailable: RecorderLike["ondataavailable"] = null;
  onstop: RecorderLike["onstop"] = null;
  onerror: RecorderLike["onerror"] = null;
  start() {
    this.state = "recording";
  }
  pause() {
    this.state = "paused";
  }
  resume() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["tail"], { type: MIME }) } as BlobEvent);
    this.onstop?.(new Event("stop"));
  }
}

const flush = async () => {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
};

async function setup(media?: () => Promise<MediaStream>) {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [meera] = await seedTwo(profiles);
  await profiles.setActive(meera.id);
  const repo = new VisitAudioRepository(db);
  const manager = new SessionManager(meera.id);
  let now = 0;
  const tracks = [{ stop: vi.fn() }];
  const stream = { getTracks: () => tracks } as unknown as MediaStream;
  const recorders: FakeRecorder[] = [];
  const getUserMedia = vi.fn(media ?? (async () => stream));
  const deps: VisitDeps = {
    getUserMedia,
    createRecorder: () => {
      const r = new FakeRecorder();
      recorders.push(r);
      return r;
    },
    estimate: async () => ({ usage: 0, quota: 10 * GB }),
    now: () => now,
    repo,
  };
  const agree = () => agreeAndStart(manager.current(), (s) => manager.isCurrent(s), meera.id, "en-IN", deps);
  const slice = () => {
    now += CHUNK_MS;
    recorders.at(-1)?.ondataavailable?.({ data: new Blob(["x"], { type: MIME }) } as BlobEvent);
  };
  return { manager, repo, deps, getUserMedia, stream, tracks, recorders, agree, slice, meera: meera.id };
}

const render = (node: ReactElement) =>
  renderToStaticMarkup(
    <LocaleProvider value={{ locale: "en-IN", t: createT("en-IN", MESSAGES), setOverrideLocale: () => undefined }}>{node}</LocaleProvider>,
  );

const snapshot = (over: Partial<VisitSnapshot> = {}): VisitSnapshot => ({
  phase: "recording",
  recordingId: "r",
  elapsedMs: 65_000,
  freeBytes: null,
  minutesLeft: 40,
  failure: null,
  attested: true,
  lastGap: null,
  ...over,
});

const noop = () => undefined;
const view = (snap: VisitSnapshot) =>
  render(
    <VisitRecorderView snap={snap} profileName="Meera" locale="ml-IN" onPause={noop} onResume={noop} onJoined={noop} onAgree={noop} onStop={noop} onDiscard={noop} />,
  );

describe("record the whole visit (#306)", () => {
  it("requests no microphone until the consent press", async () => {
    const { getUserMedia, agree } = await setup();
    const media = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: media } });
    const html = render(
      <RecordVisit profileId="p" profileName="Meera" locale="en-IN" session={new SessionManager("p").current()} isCurrent={() => true} />,
    );
    expect(html).toContain("Record the whole visit");
    expect(render(<VisitSetup locale="en-IN" onLocale={noop} minutes={12} />)).toContain("Audio stays on this device");
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(media).not.toHaveBeenCalled();
    await agree().started;
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("shows minutes of space, capped at the visit limit", () => {
    expect(minutesFromSpace(null)).toBeNull();
    expect(minutesFromSpace(MIN_FREE_BYTES - 1)).toBe(0);
    expect(minutesFromSpace(MIN_FREE_BYTES + 7 * BYTES_PER_MINUTE)).toBe(7);
    expect(minutesFromSpace(100 * GB)).toBe(60);
  });

  it("recording screen shows profile, language, place, elapsed and minutes left", () => {
    const html = view(snapshot());
    for (const text of ["Meera", "മലയാളം", "On this device", "01:05", "of 60:00", "About 40 minutes of space left"]) expect(html).toContain(text);
    expect(view(snapshot({ phase: "paused", failure: "no_space", lastGap: "low_storage" }))).toContain("low on space");
  });

  it("someone joining pauses and needs the consent press again before Resume", async () => {
    const { agree } = await setup();
    const { capture, started } = agree();
    await started;
    await capture.pause("participant_joined");
    expect(capture.snapshot()).toMatchObject({ phase: "paused", attested: false });
    const blocked = view(capture.snapshot());
    expect(blocked).toContain("Everyone in the room agreed to be recorded");
    expect(blocked).not.toContain("Resume");
    await capture.resume();
    expect(capture.snapshot().phase).toBe("paused");
    capture.attest(true);
    expect(view(capture.snapshot())).toContain("Resume");
    await capture.resume();
    expect(capture.snapshot().phase).toBe("recording");
  });

  it("discard confirm names the recording; only confirming removes it", async () => {
    const { agree, repo, meera, slice, tracks } = await setup();
    const { capture, started } = agree();
    await started;
    slice();
    await flush();
    const html = render(<DiscardConfirm startedAt="2026-12-13T05:00:00.000Z" elapsedMs={65_000} onConfirm={noop} onCancel={noop} />);
    expect(html).toContain("2026");
    expect(html).toContain("01:05 long");
    expect(html).toContain("Cancel");
    expect(await repo.list(meera)).toHaveLength(1);
    await capture.discard();
    expect(await repo.list(meera)).toEqual([]);
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("leaving the screen stops all tracks and keeps what was recorded", async () => {
    const { agree, repo, meera, slice, tracks } = await setup();
    const { capture, started } = agree();
    await started;
    slice();
    await releaseCapture(capture);
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(await repo.list(meera)).toMatchObject([{ state: "stopped" }]);
  });

  it("leaving while permission is pending stops the late stream and keeps no row", async () => {
    let grant: (s: MediaStream) => void = noop;
    const { agree, repo, meera, stream, tracks } = await setup(() => new Promise<MediaStream>((r) => (grant = r)));
    const { capture, started } = agree();
    await flush();
    const released = releaseCapture(capture);
    grant(stream);
    await Promise.all([released, started]);
    await flush();
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(await repo.list(meera)).toEqual([]);
  });

  it("a profile switch stops all tracks", async () => {
    const { agree, manager, tracks } = await setup();
    const { started } = agree();
    await started;
    manager.switchTo("5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c02");
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("plays one URL per part and revokes them all", async () => {
    const { agree, repo, meera, slice } = await setup();
    const { capture, started } = agree();
    await started;
    slice();
    await capture.stop();
    const [row] = await repo.list(meera);
    let n = 0;
    const api = { createObjectURL: vi.fn(() => `blob:${n++}`), revokeObjectURL: vi.fn() };
    const got = await loadParts(repo, meera, row, () => true, api);
    expect(got?.urls).toEqual(["blob:0"]);
    got?.revoke();
    expect(api.revokeObjectURL).toHaveBeenCalledWith("blob:0");
    expect(await loadParts(repo, meera, row, () => false, api)).toBeNull();
    expect(api.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it("delete audio keeps the row and shows Audio deleted", async () => {
    const { agree, repo, meera, slice } = await setup();
    const { capture, started } = agree();
    await started;
    slice();
    await capture.pause("paused");
    await capture.stop();
    await repo.removeAudio(meera, capture.snapshot().recordingId!);
    const [row] = await repo.list(meera);
    const html = render(<ul><VisitRow recording={row} onAction={noop} /></ul>);
    expect(html).toContain("Audio deleted");
    expect(html).toContain("1 gap");
    expect(html).toContain("Delete recording");
    expect(html).not.toContain(">Play<");
  });
});
