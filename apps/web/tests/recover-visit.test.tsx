import { IDBFactory } from "fake-indexeddb";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { agreeAndStart, releaseCapture, VisitRecorderView } from "@/components/consultation/RecordVisit";
import { RecoveryCard, recoverRows, resolveVisit } from "@/components/consultation/RecoverVisit";
import { attachVisitLifecycle } from "@/lib/consultation/visitRecovery";
import { type VisitDeps } from "@/lib/consultation/visitCapture";
import { openDb, request } from "@/lib/db/idb";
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

async function setup(media?: () => Promise<MediaStream>) {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  const [meera] = await seedTwo(profiles);
  await profiles.setActive(meera.id);
  const repo = new VisitAudioRepository(db);
  const manager = new SessionManager(meera.id);
  const now = 0;
  const tracks = [Object.assign(new EventTarget(), { stop: vi.fn() })];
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
  const row = await repo.create(meera.id, "en-IN", new Date().toISOString());
  await repo.startPart(meera.id, row.id, MIME, 0);
  await repo.appendChunk(meera.id, row.id, 0, 0, new Blob(["clip"]), CHUNK_MS);
  const session = manager.current();
  const recover = () => recoverRows(repo, manager, session, new Set());
  const agree = () => agreeAndStart(session, (s) => manager.isCurrent(s), meera.id, "en-IN", deps, row.id);
  return { db, manager, repo, session, getUserMedia, agree, recover, id: row.id, profileId: meera.id };
}

const render = (node: ReactElement) =>
  renderToStaticMarkup(
    <LocaleProvider value={{ locale: "en-IN", t: createT("en-IN", MESSAGES), setOverrideLocale: () => undefined }}>{node}</LocaleProvider>,
  );

const noop = () => undefined;
const network = vi.fn();
beforeEach(() => { vi.stubGlobal("fetch", network); });
afterEach(() => {
  vi.unstubAllGlobals();
  expect(network).not.toHaveBeenCalled();
});

it("shows unfinished audio without starting a microphone; consent continues the same recording and hiding pauses it", async () => {
  const { recover, id, getUserMedia, agree } = await setup();
  const [row] = await recover();
  const card = render(<RecoveryCard row={row} confirming={false} disabled={false} onAction={noop} />);
  expect(card).toContain("Continue recording");
  expect(card).toContain("Recorded: 00:05");
  expect(card).toContain("Recording ended unexpectedly.");
  expect(card).not.toContain("crashed");
  expect(getUserMedia).not.toHaveBeenCalled();
  const { capture, started } = agree();
  await started;
  expect(getUserMedia).toHaveBeenCalledTimes(1);
  expect(capture.snapshot()).toMatchObject({ phase: "recording", recordingId: id });
  const doc = Object.assign(new EventTarget(), { visibilityState: "hidden" });
  const off = attachVisitLifecycle(capture, new EventTarget(), doc);
  doc.dispatchEvent(new Event("visibilitychange"));
  const snap = capture.snapshot();
  expect(snap.phase).toBe("paused");
  const paused = render(<VisitRecorderView snap={snap} profileName="Test" locale="en-IN" onPause={noop}
    onResume={noop} onJoined={noop} onAgree={noop} onStop={noop} onDiscard={noop} />);
  expect(paused).toContain("The app moved to the background.");
  expect(paused).not.toContain("backgrounded");
  off();
  await capture.stop();
});

it("keeps prior audio when a continuation is cancelled during permission", async () => {
  const { id, recover, agree, getUserMedia, repo, profileId } = await setup();
  await recover();
  const { capture, started } = agree();
  await releaseCapture(capture, id);
  await started;
  expect(getUserMedia).not.toHaveBeenCalled();
  expect((await repo.partBlob(profileId, id, 0)).size).toBe(4);
});

it("finishes as is and removes the card without deleting audio", async () => {
  const { id, recover, repo, manager, session, profileId } = await setup();
  await recover();
  await resolveVisit(repo, manager, session, id, "finish");
  expect(await recover()).toEqual([]);
  expect((await repo.get(profileId, id))?.state).toBe("stopped");
  expect((await repo.partBlob(profileId, id, 0)).size).toBe(4);
});

it("shows confirmation before deleting both the row and audio", async () => {
  const { id, recover, db, repo, manager, session, profileId } = await setup();
  const [row] = await recover();
  const card = render(<RecoveryCard row={row} confirming disabled={false} onAction={noop} />);
  expect(card).toContain("This cannot be undone.");
  expect(card).toContain("Cancel");
  const chunks = () => request(db.transaction("visitAudioChunks").objectStore("visitAudioChunks").count());
  expect(await chunks()).toBe(1);
  await resolveVisit(repo, manager, session, id, "delete");
  expect(await chunks()).toBe(0);
  expect(await repo.get(profileId, id)).toBeNull();
});
