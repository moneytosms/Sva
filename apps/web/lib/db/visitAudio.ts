import { z } from "zod";
import { ConsultationDraft, type NewDraft } from "@/lib/consultation/model";
import { insertRetainedDraft } from "./consultations";
import { getDeviceId, newId, request, StampFields, stamp, type StoreName, transact } from "./idb";
import { isActive, type LocaleCode } from "./profiles";

// A full consultation is recorded as ordered, recoverable chunks (M6, #304). This module
// only stores them. Capture, recovery and transcription live in other tickets.
export const VISIT_LIMIT_MS = 3_600_000;
export const CHUNK_MS = 5_000;
const MAX_PARTS = 200;
const MAX_GAPS = 500;
const MAX_UNCERTAIN_SEGMENTS = 1000;

export const GapReason = z.enum(["paused", "backgrounded", "interrupted", "low_storage", "participant_joined", "crashed", "mic_lost"]);
export type GapReason = z.infer<typeof GapReason>;

export const VisitPart = z.strictObject({
  part: z.number().int().min(0),
  offsetMs: z.number().int().min(0),
  durationMs: z.number().int().min(0),
  mimeType: z.string().min(1).max(100),
  bytes: z.number().int().min(0),
});
export type VisitPart = z.infer<typeof VisitPart>;

export const VisitGap = z.strictObject({
  atMs: z.number().int().min(0),
  durationMs: z.number().int().min(0).nullable(),
  reason: GapReason,
});
export type VisitGap = z.infer<typeof VisitGap>;

export const VisitRecording = z.strictObject({
  ...StampFields,
  id: z.uuid(),
  profileId: z.uuid(),
  locale: z.enum(["en-IN", "ml-IN", "hi-IN"]),
  state: z.enum(["capturing", "paused", "stopped", "interrupted"]),
  consentAt: z.iso.datetime(),
  startedAt: z.iso.datetime(),
  parts: z.array(VisitPart).max(MAX_PARTS),
  gaps: z.array(VisitGap).max(MAX_GAPS),
  transcript: z
    .strictObject({ consultationId: z.uuid(), uncertainSegmentIds: z.array(z.uuid()).max(MAX_UNCERTAIN_SEGMENTS) })
    .nullable(),
  audioDeleted: z.boolean(),
});
export type VisitRecording = z.infer<typeof VisitRecording>;

export class VisitAudioRejected extends Error {
  constructor(readonly code: "not_active" | "not_found" | "bad_order" | "too_long" | "audio_deleted") {
    super(code);
    this.name = "VisitAudioRejected";
  }
}

// One row per chunk, keyed `${recordingId}:${part}:${seq}`. Not exported: the bytes never leave the device.
const ChunkRow = z.strictObject({
  id: z.string(),
  recordingId: z.uuid(),
  profileId: z.uuid(),
  part: z.number().int().min(0),
  seq: z.number().int().min(0),
  bytes: z.number().int().min(0),
  blob: z.instanceof(Blob),
});
type ChunkRow = z.infer<typeof ChunkRow>;

const WRITE: StoreName[] = ["profiles", "meta", "visitRecordings", "visitAudioChunks"];

async function requireActive(t: IDBTransaction, profileId: string): Promise<void> {
  if (!(await isActive(t, profileId))) throw new VisitAudioRejected("not_active");
}

// Another profile's recording is "not found", never a different error that would reveal it exists.
async function loadRecording(t: IDBTransaction, profileId: string, id: string): Promise<VisitRecording> {
  const p = VisitRecording.safeParse(await request(t.objectStore("visitRecordings").get(id)));
  if (!p.success || p.data.profileId !== profileId) throw new VisitAudioRejected("not_found");
  return p.data;
}

async function chunksOf(t: IDBTransaction, recordingId: string): Promise<ChunkRow[]> {
  const rows = (await request(t.objectStore("visitAudioChunks").index("recordingId").getAll(recordingId))) as unknown[];
  return rows.flatMap((r) => {
    const p = ChunkRow.safeParse(r);
    return p.success ? [p.data] : [];
  });
}

async function deleteChunks(t: IDBTransaction, recordingId: string): Promise<void> {
  const chunks = t.objectStore("visitAudioChunks");
  for (const key of await request(chunks.index("recordingId").getAllKeys(recordingId))) await request(chunks.delete(key));
}

// Writes the recording with a fresh stamp. Only called inside a write transaction that includes "meta".
async function stampedPut(t: IDBTransaction, cur: VisitRecording, change: Partial<VisitRecording>): Promise<VisitRecording> {
  const row = VisitRecording.parse({ ...cur, ...change, ...stamp(cur, { now: new Date(), deviceId: await getDeviceId(t) }) });
  await request(t.objectStore("visitRecordings").put(row));
  return row;
}

export class VisitAudioRepository {
  constructor(private readonly db: IDBDatabase) {}

  // A new recording in the "capturing" state, with no parts or gaps.
  async create(profileId: string, locale: LocaleCode, consentAt: string): Promise<VisitRecording> {
    const now = new Date();
    return transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      const s = stamp(null, { now, deviceId: await getDeviceId(t) });
      const row = VisitRecording.parse({
        ...s,
        id: newId(now.getTime()),
        profileId,
        locale,
        state: "capturing",
        consentAt,
        startedAt: now.toISOString(),
        parts: [],
        gaps: [],
        transcript: null,
        audioDeleted: false,
      });
      await request(t.objectStore("visitRecordings").add(row));
      return row;
    });
  }

  async get(profileId: string, id: string): Promise<VisitRecording | null> {
    return transact(this.db, ["visitRecordings"], "readonly", async (t) => {
      const p = VisitRecording.safeParse(await request(t.objectStore("visitRecordings").get(id)));
      return p.success && p.data.profileId === profileId ? p.data : null;
    });
  }

  // Newest first.
  async list(profileId: string): Promise<VisitRecording[]> {
    const rows = await transact(this.db, ["visitRecordings"], "readonly", async (t) =>
      (await request(t.objectStore("visitRecordings").index("profileId").getAll(profileId))) as unknown[],
    );
    return rows
      .flatMap((r) => {
        const p = VisitRecording.safeParse(r);
        return p.success && p.data.profileId === profileId ? [p.data] : [];
      })
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
  }

  // Returns the new part's index. A part may not start before the previous one ends.
  async startPart(profileId: string, id: string, mimeType: string, offsetMs: number): Promise<number> {
    return transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      const cur = await loadRecording(t, profileId, id);
      if (cur.audioDeleted) throw new VisitAudioRejected("audio_deleted");
      if (cur.parts.length >= MAX_PARTS) throw new VisitAudioRejected("too_long");
      const last = cur.parts.at(-1);
      if (last && offsetMs < last.offsetMs + last.durationMs) throw new VisitAudioRejected("bad_order");
      const part = cur.parts.length;
      await stampedPut(t, cur, { parts: [...cur.parts, { part, offsetMs, durationMs: 0, mimeType, bytes: 0 }] });
      return part;
    });
  }

  // `seq` must follow the part's last chunk. Repeating the last chunk is a retry and writes nothing.
  async appendChunk(profileId: string, id: string, part: number, seq: number, blob: Blob, durationMs: number): Promise<void> {
    return transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      const cur = await loadRecording(t, profileId, id);
      if (cur.audioDeleted) throw new VisitAudioRejected("audio_deleted");
      if (!cur.parts.some((x) => x.part === part)) throw new VisitAudioRejected("not_found");
      if (!Number.isInteger(seq) || seq < 0) throw new VisitAudioRejected("bad_order");
      const last = (await chunksOf(t, id)).reduce((m, c) => (c.part === part ? Math.max(m, c.seq) : m), -1);
      if (seq === last) return;
      if (seq !== last + 1) throw new VisitAudioRejected("bad_order");
      const total = cur.parts.reduce((n, x) => n + x.durationMs, 0);
      if (total + durationMs > VISIT_LIMIT_MS) throw new VisitAudioRejected("too_long");
      await request(
        t.objectStore("visitAudioChunks").add({ id: `${id}:${part}:${seq}`, recordingId: id, profileId, part, seq, bytes: blob.size, blob }),
      );
      await stampedPut(t, cur, {
        parts: cur.parts.map((x) => (x.part === part ? { ...x, bytes: x.bytes + blob.size, durationMs: x.durationMs + durationMs } : x)),
      });
    });
  }

  private update(profileId: string, id: string, change: (cur: VisitRecording) => Partial<VisitRecording>): Promise<VisitRecording> {
    return transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      const cur = await loadRecording(t, profileId, id);
      return stampedPut(t, cur, change(cur));
    });
  }

  async setState(profileId: string, id: string, state: VisitRecording["state"]): Promise<VisitRecording> {
    return this.update(profileId, id, () => ({ state }));
  }

  // Recovery may run in two tabs. Test the state and append its gap in one transaction.
  async markInterrupted(profileId: string, id: string): Promise<VisitRecording> {
    return transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      const cur = await loadRecording(t, profileId, id);
      if (cur.state !== "capturing") return cur;
      if (cur.gaps.length >= MAX_GAPS) throw new VisitAudioRejected("too_long");
      const last = cur.parts.at(-1);
      const atMs = last ? last.offsetMs + last.durationMs : 0;
      return stampedPut(t, cur, {
        state: "interrupted",
        gaps: [...cur.gaps, { atMs, durationMs: null, reason: "crashed" }],
      });
    });
  }

  async addGap(profileId: string, id: string, gap: VisitGap): Promise<VisitRecording> {
    return this.update(profileId, id, (cur) => {
      if (cur.gaps.length >= MAX_GAPS) throw new VisitAudioRejected("too_long");
      return { gaps: [...cur.gaps, gap] };
    });
  }

  // Chunks of one part in seq order, typed with that part's mime type.
  async partBlob(profileId: string, id: string, part: number): Promise<Blob> {
    return transact(this.db, ["visitRecordings", "visitAudioChunks"], "readonly", async (t) => {
      const cur = await loadRecording(t, profileId, id);
      if (cur.audioDeleted) throw new VisitAudioRejected("audio_deleted");
      const p = cur.parts.find((x) => x.part === part);
      if (!p) throw new VisitAudioRejected("not_found");
      const rows = (await chunksOf(t, id)).filter((c) => c.part === part).sort((a, b) => a.seq - b.seq);
      return new Blob(rows.map((r) => r.blob), { type: p.mimeType });
    });
  }

  async linkTranscript(profileId: string, id: string, consultationId: string, uncertainSegmentIds: string[]): Promise<VisitRecording> {
    return this.update(profileId, id, () => ({ transcript: { consultationId, uncertainSegmentIds } }));
  }

  async retainServerTranscript(
    profileId: string, id: string, segments: NewDraft["segments"], questions: NewDraft["questions"], signal: AbortSignal,
  ): Promise<ConsultationDraft> {
    return transact(this.db, ["profiles", "meta", "visitRecordings", "consultations", "transcriptRevisions", "consents"], "readwrite", async (t) => {
      const cancel = () => t.abort();
      signal.throwIfAborted();
      signal.addEventListener("abort", cancel, { once: true });
      t.addEventListener("complete", () => signal.removeEventListener("abort", cancel), { once: true });
      t.addEventListener("abort", () => signal.removeEventListener("abort", cancel), { once: true });
      await requireActive(t, profileId);
      const cur = await loadRecording(t, profileId, id);
      if (cur.transcript) {
        const existing = ConsultationDraft.safeParse(await request(t.objectStore("consultations").get(cur.transcript.consultationId)));
        if (existing.success && existing.data.profileId === profileId) return existing.data;
      }
      if (cur.state !== "stopped") throw new VisitAudioRejected("bad_order");
      if (cur.audioDeleted) throw new VisitAudioRejected("audio_deleted");
      const { draft } = await insertRetainedDraft(t, { profileId, locale: cur.locale, segments, questions, source: "local", fixtureId: null },
        new Date(), cur.startedAt);
      await stampedPut(t, cur, { transcript: { consultationId: draft.id, uncertainSegmentIds: [] } });
      return draft;
    });
  }

  // Deletes the chunks and keeps the row, so the timeline and gaps survive.
  async removeAudio(profileId: string, id: string): Promise<VisitRecording> {
    return transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      const cur = await loadRecording(t, profileId, id);
      await deleteChunks(t, id);
      return stampedPut(t, cur, { audioDeleted: true });
    });
  }

  async remove(profileId: string, id: string): Promise<void> {
    await transact(this.db, WRITE, "readwrite", async (t) => {
      await requireActive(t, profileId);
      await loadRecording(t, profileId, id);
      await deleteChunks(t, id);
      await request(t.objectStore("visitRecordings").delete(id));
    });
  }
}
