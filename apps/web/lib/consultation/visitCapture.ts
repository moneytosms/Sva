// Long visit capture (#305). A separate engine from ConsultationRecorder (120 s clips, Ayu
// commands), which keeps its limits. Starts only from a user press after everyone agreed,
// stops itself at the visit limit, and writes ordered chunks through the visit repository
// (#304). Recording time excludes pauses, so every offset is a position on the visit timeline.
import type { LocaleCode } from "@/lib/db/profiles";
import { CHUNK_MS, type GapReason, VISIT_LIMIT_MS, type VisitAudioRepository, type VisitRecording } from "@/lib/db/visitAudio";
import { getStorageStatus } from "@/lib/platform/storage";
import type { Session } from "@/lib/session/session";
import type { RecorderLike } from "@/lib/voice/recorder";

export type VisitPhase = "idle" | "requesting" | "recording" | "paused" | "stopped" | "discarded" | "error";
export type VisitFailure = "not_attested" | "denied" | "no_mic" | "unsupported" | "no_space" | "storage";

export const MIN_FREE_BYTES = 50 * 1024 * 1024;
// About 32 kbps Opus. Used only for the space estimate shown to people.
export const BYTES_PER_MINUTE = 250_000;
// Each part is a separate MediaRecorder run so it decodes on its own.
export const PART_MS = 120_000;
const SPACE_EVERY_CHUNKS = 12;
const START_FROM: VisitPhase[] = ["idle", "error", "stopped"];
const PREFERRED_TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"];

export type VisitSnapshot = {
  phase: VisitPhase;
  recordingId: string | null;
  elapsedMs: number;
  freeBytes: number | null;
  minutesLeft: number | null;
  failure: VisitFailure | null;
  attested: boolean;
  lastGap: GapReason | null;
};

export type VisitDeps = {
  getUserMedia: (c: MediaStreamConstraints) => Promise<MediaStream>;
  createRecorder: (s: MediaStream) => RecorderLike;
  estimate: () => Promise<{ usage?: number; quota?: number }>;
  now: () => number;
  repo: VisitAudioRepository;
};

function mediaFailure(e: unknown): VisitFailure {
  const name = e instanceof Error || e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") return "no_mic";
  return "unsupported";
}

// The last part's end is where a continued recording picks up the timeline.
function timelineEnd(parts: VisitRecording["parts"]): number {
  const last = parts.at(-1);
  return last ? last.offsetMs + last.durationMs : 0;
}

export class VisitCapture {
  private phase: VisitPhase = "idle";
  private failure: VisitFailure | null = null;
  private attested = false;
  private consentAt: string | null = null;
  private lastGap: GapReason | null = null;
  private lastFree: number | null = null;
  private recordingId: string | null = null;
  // Timeline position where this session's recording starts (non-zero when continuing).
  private base = 0;
  // Recorded time excluding pauses: `recMs` plus the open span since `since`.
  private recMs = 0;
  private since: number | null = null;
  // Recorded-clock position where the last accounted chunk ended, and where the current part began.
  private mark = 0;
  private partStart = 0;
  private part = 0;
  private chunks = 0;
  private rec: RecorderLike | null = null;
  private stream: MediaStream | null = null;
  private pausedAt: { atMs: number; at: number; reason: GapReason } | null = null;
  private starting = false;
  private discarded = false;
  private closed = false;
  // A retired recorder's last chunk is stamped with the clock value when it was stopped, not when it arrives.
  private readonly frozenAt = new Map<RecorderLike, number>();
  private readonly stopWaiters = new Map<RecorderLike, () => void>();
  // Every repository write runs in order, one at a time.
  private queue: Promise<void> = Promise.resolve();
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly session: Session,
    private readonly isCurrent: (s: Session) => boolean,
    private readonly profileId: string,
    private readonly locale: LocaleCode,
    private readonly deps: VisitDeps,
  ) {
    session.signal.addEventListener("abort", () => this.interrupt(), { once: true });
  }

  snapshot(): VisitSnapshot {
    const elapsedMs = this.elapsed();
    const free = this.lastFree;
    const minutesLeft =
      free === null
        ? null
        : Math.min(Math.floor(Math.max(0, VISIT_LIMIT_MS - elapsedMs) / 60_000), Math.max(0, Math.floor((free - MIN_FREE_BYTES) / BYTES_PER_MINUTE)));
    return {
      phase: this.phase,
      recordingId: this.recordingId,
      elapsedMs,
      freeBytes: free,
      minutesLeft,
      failure: this.failure,
      attested: this.attested,
      lastGap: this.lastGap,
    };
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  // The explicit "Everyone agreed" press. Capture cannot start, and cannot resume after a
  // participant joined, until this is true again.
  attest(everyoneAgreed: boolean): void {
    this.consentAt = everyoneAgreed ? new Date().toISOString() : null;
    this.attested = everyoneAgreed;
    this.emit();
  }

  async start(continueRecordingId?: string): Promise<void> {
    if (!START_FROM.includes(this.phase) || !this.live()) return;
    if (!this.attested) return this.refuse("not_attested");
    this.phase = "requesting";
    this.failure = null;
    this.closed = false;
    this.discarded = false;
    this.starting = true;
    this.emit();

    const free = await this.checkSpace();
    if (this.stale()) return this.abandon(false, null);
    if (free !== null && free < MIN_FREE_BYTES) return this.abandon(false, "no_space");

    const opened = await this.open(continueRecordingId).catch(() => null);
    if (!opened) return this.abandon(false, this.stale() ? null : "storage");
    const { row, created } = opened;
    this.recordingId = row.id;
    this.base = timelineEnd(row.parts);
    if (this.stale()) return this.abandon(created, null);

    let stream: MediaStream;
    try {
      stream = await this.deps.getUserMedia({ audio: true, video: false });
    } catch (e) {
      return this.abandon(created, mediaFailure(e));
    }
    if (this.stale()) {
      for (const t of stream.getTracks()) t.stop();
      return this.abandon(created, null);
    }
    this.stream = stream;

    let rec: RecorderLike;
    try {
      rec = this.deps.createRecorder(stream);
      this.part = await this.deps.repo.startPart(this.profileId, row.id, rec.mimeType || "audio/webm", this.base);
    } catch {
      return this.abandon(created, "unsupported");
    }
    if (this.stale()) return this.abandon(created, null);

    this.recMs = 0;
    this.since = this.deps.now();
    this.mark = 0;
    this.partStart = 0;
    this.chunks = 0;
    this.attach(rec, this.part, row.id);
    try {
      rec.start(CHUNK_MS);
    } catch {
      return this.abandon(created, "unsupported");
    }
    this.rec = rec;
    this.starting = false;
    this.phase = "recording";
    this.emit();
  }

  // Pauses write nothing until they end, so the gap row is complete (the repository cannot
  // close an open gap). A pause that never ends is written open at stop, interrupt or discard.
  async pause(reason: GapReason): Promise<void> {
    // Consent is withdrawn in every phase, including while requesting, so start cannot record the new person.
    if (reason === "participant_joined") {
      this.attested = false;
      this.lastGap = reason;
    }
    const rec = this.rec;
    if (this.phase === "paused" && this.pausedAt) {
      // Already paused: one gap row keeps its start and total duration; a participant joining makes it that reason.
      if (reason === "participant_joined") this.pausedAt.reason = reason;
      this.emit();
      return;
    }
    if (this.phase !== "recording" || !rec) {
      this.emit();
      return;
    }
    const at = this.clock();
    this.recMs = at;
    this.since = null;
    try {
      rec.pause();
    } catch {
      return this.fail("unsupported");
    }
    this.pausedAt = { atMs: this.base + at, at: this.deps.now(), reason };
    this.lastGap = reason;
    this.phase = "paused";
    this.emit();
  }

  async resume(): Promise<void> {
    const rec = this.rec;
    if (this.phase !== "paused" || !rec || !this.live()) return;
    if (!this.attested) {
      this.failure = "not_attested";
      this.emit();
      return;
    }
    try {
      rec.resume();
    } catch {
      return this.fail("unsupported");
    }
    const gap = this.pausedAt;
    this.pausedAt = null;
    this.since = this.deps.now();
    this.phase = "recording";
    this.failure = null;
    this.emit();
    if (gap && this.recordingId) {
      const id = this.recordingId;
      const durationMs = Math.max(0, Math.round(this.deps.now() - gap.at));
      void this.write(() => this.deps.repo.addGap(this.profileId, id, { atMs: gap.atMs, durationMs, reason: gap.reason }));
    }
  }

  async stop(): Promise<void> {
    const rec = this.rec;
    if (!rec) return;
    this.rec = null;
    const at = this.clock();
    this.recMs = at;
    this.since = null;
    this.frozenAt.set(rec, at);
    const done = new Promise<void>((resolve) => this.stopWaiters.set(rec, resolve));
    try {
      if (rec.state === "inactive") this.releaseWaiter(rec);
      else rec.stop();
    } catch {
      this.releaseWaiter(rec);
    }
    await done;
    this.releaseStream();
    if (this.closed) return;
    const id = this.recordingId;
    const gap = this.pausedAt;
    this.pausedAt = null;
    if (id && gap) await this.write(() => this.deps.repo.addGap(this.profileId, id, { atMs: gap.atMs, durationMs: null, reason: gap.reason }));
    const ok = id ? await this.write(() => this.deps.repo.setState(this.profileId, id, "stopped")) : true;
    if (this.closed) return;
    this.phase = ok ? "stopped" : "error";
    this.failure = ok ? null : "storage";
    this.emit();
  }

  // Stops the tracks, drops the recording and its chunks. A start still in flight cleans up itself.
  async discard(): Promise<void> {
    if (this.phase === "discarded") return;
    const rec = this.rec;
    this.rec = null;
    this.pausedAt = null;
    this.discarded = true;
    this.closed = true;
    this.phase = "discarded";
    this.failure = null;
    this.killRecorder(rec);
    this.releaseStream();
    const id = this.recordingId;
    if (id && !this.starting) await this.write(() => this.deps.repo.remove(this.profileId, id));
    this.emit();
  }

  liveTracks(): MediaStreamTrack[] {
    return this.stream?.getTracks() ?? [];
  }

  private elapsed(): number {
    return this.base + this.clock();
  }

  // Recorded time on this session's clock, capped so the visit never passes its limit.
  private clock(): number {
    const raw = this.recMs + (this.since === null ? 0 : this.deps.now() - this.since);
    return Math.round(Math.max(0, Math.min(raw, VISIT_LIMIT_MS - this.base)));
  }

  private live(): boolean {
    return !this.session.signal.aborted && this.isCurrent(this.session);
  }

  // A start whose consent was withdrawn while it waited must not record.
  private stale(): boolean {
    return this.phase !== "requesting" || !this.live() || !this.attested;
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private refuse(f: VisitFailure): void {
    this.phase = "error";
    this.failure = f;
    this.emit();
  }

  private async checkSpace(): Promise<number | null> {
    let free: number | null = null;
    try {
      const e = await this.deps.estimate();
      if (e.usage !== undefined && e.quota !== undefined) free = e.quota - e.usage;
    } catch {
      free = null;
    }
    this.lastFree = free;
    return free;
  }

  // Every 12th chunk: a low-space pause keeps what was recorded and says why.
  private async spaceCheck(): Promise<void> {
    const free = await this.checkSpace();
    if (free === null || free >= MIN_FREE_BYTES || !this.live()) return;
    if (this.phase === "recording" && this.rec) {
      this.failure = "no_space";
      await this.pause("low_storage");
    }
  }

  private async open(continueId: string | undefined): Promise<{ row: VisitRecording; created: boolean }> {
    if (continueId === undefined) {
      const row = await this.deps.repo.create(this.profileId, this.locale, this.consentAt ?? new Date().toISOString());
      return { row, created: true };
    }
    const row = await this.deps.repo.get(this.profileId, continueId);
    if (!row) throw new Error("not_found");
    return { row, created: false };
  }

  // Leaves no stream, and no empty recording row, behind. A continued recording is kept.
  private async abandon(created: boolean, failure: VisitFailure | null): Promise<void> {
    this.starting = false;
    this.releaseStream();
    const id = this.recordingId;
    if (id && (created || this.discarded)) {
      await this.write(() => this.deps.repo.remove(this.profileId, id));
      if (created) this.recordingId = null;
    }
    if (this.phase !== "discarded") {
      this.phase = "error";
      this.failure = failure ?? (this.attested ? null : "not_attested");
    }
    this.emit();
  }

  private attach(rec: RecorderLike, part: number, id: string): void {
    let seq = 0;
    rec.ondataavailable = (e: BlobEvent) => {
      if (!this.live() || this.discarded) return;
      const end = this.frozenAt.get(rec) ?? this.clock();
      const dur = Math.max(0, end - this.mark);
      this.mark = Math.max(this.mark, end);
      if (e.data.size === 0 && dur === 0) return;
      const s = seq++;
      void this.write(() => this.deps.repo.appendChunk(this.profileId, id, part, s, e.data, dur));
      this.chunks += 1;
      if (this.chunks % SPACE_EVERY_CHUNKS === 0) void this.spaceCheck();
      if (rec !== this.rec) return;
      if (this.clock() >= VISIT_LIMIT_MS - this.base) {
        void this.stop();
        return;
      }
      if (this.mark - this.partStart >= PART_MS) this.rotate();
      this.emit();
    };
    rec.onstop = () => {
      this.frozenAt.delete(rec);
      this.releaseWaiter(rec);
    };
    rec.onerror = () => {
      if (this.rec === rec) this.fail("unsupported");
    };
  }

  // Ends the current part and opens the next on the same stream. No gap: rotation is not a pause.
  private rotate(): void {
    const old = this.rec;
    const stream = this.stream;
    if (!old || !stream) return;
    const at = this.clock();
    this.rec = null;
    this.frozenAt.set(old, at);
    try {
      old.stop();
    } catch {
      this.frozenAt.delete(old);
    }
    const part = this.part + 1;
    const id = this.recordingId;
    if (!id) return this.fail("storage");
    let next: RecorderLike;
    try {
      next = this.deps.createRecorder(stream);
    } catch {
      return this.fail("unsupported");
    }
    this.part = part;
    this.partStart = at;
    const offset = this.base + at;
    const mime = next.mimeType || "audio/webm";
    void this.write(async () => {
      const got = await this.deps.repo.startPart(this.profileId, id, mime, offset);
      if (got !== part) throw new Error("part_mismatch");
    });
    this.attach(next, part, id);
    try {
      next.start(CHUNK_MS);
    } catch {
      return this.fail("unsupported");
    }
    this.rec = next;
  }

  private interrupt(): void {
    if (this.phase === "stopped" || this.phase === "discarded" || this.phase === "idle" || this.closed) return;
    const rec = this.rec;
    this.rec = null;
    this.closed = true;
    this.releaseStream();
    this.killRecorder(rec);
    const id = this.recordingId;
    const gap = this.pausedAt;
    this.pausedAt = null;
    this.phase = "error";
    this.failure = null;
    if (id) {
      if (gap) void this.write(() => this.deps.repo.addGap(this.profileId, id, { atMs: gap.atMs, durationMs: null, reason: gap.reason }));
      void this.write(() => this.deps.repo.setState(this.profileId, id, "interrupted"));
    }
    this.emit();
  }

  private fail(f: VisitFailure): void {
    const rec = this.rec;
    this.rec = null;
    this.pausedAt = null;
    this.closed = true;
    this.killRecorder(rec);
    this.releaseStream();
    const id = this.recordingId;
    if (id) void this.write(() => this.deps.repo.setState(this.profileId, id, "interrupted"));
    this.phase = "error";
    this.failure = f;
    this.emit();
  }

  private killRecorder(rec: RecorderLike | null): void {
    if (!rec) return;
    rec.ondataavailable = null;
    rec.onstop = null;
    rec.onerror = null;
    this.frozenAt.delete(rec);
    this.releaseWaiter(rec);
    try {
      if (rec.state !== "inactive") rec.stop();
    } catch {
      // Already stopped by the browser.
    }
  }

  private releaseWaiter(rec: RecorderLike): void {
    const w = this.stopWaiters.get(rec);
    this.stopWaiters.delete(rec);
    w?.();
  }

  private releaseStream(): void {
    for (const t of this.stream?.getTracks() ?? []) t.stop();
    this.stream = null;
  }

  // Storage errors pause the capture with a reason, so the lost span is visible on the timeline.
  private write(op: () => Promise<unknown>): Promise<boolean> {
    const run = this.queue.then(async () => {
      try {
        await op();
        return true;
      } catch {
        this.onWriteError();
        return false;
      }
    });
    this.queue = run.then(() => undefined);
    return run;
  }

  private onWriteError(): void {
    if (!this.live() || this.closed) return;
    this.failure = "storage";
    if (this.phase === "recording" && this.rec) void this.pause("low_storage");
    this.emit();
  }
}

// Browser deps for the visit capture. Null where the browser cannot record or is not a secure context.
export function browserVisitDeps(repo: VisitAudioRepository): VisitDeps | null {
  if (typeof window === "undefined" || !window.isSecureContext) return null;
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return null;
  return {
    getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
    createRecorder: (stream) => {
      const mimeType = PREFERRED_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
      return new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    },
    estimate: async () => {
      const s = await getStorageStatus();
      return { usage: s.usageBytes ?? undefined, quota: s.quotaBytes ?? undefined };
    },
    now: () => performance.now(),
    repo,
  };
}
