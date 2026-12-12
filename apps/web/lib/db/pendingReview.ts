import { CandidateRecord, ConsultationReview, proposalEvidence, type TranscriptRevision } from "@sva/contracts";
import { ConsultationDraft, StoredRevision } from "@/lib/consultation/model";
import { request, transact } from "./idb";
import { isActive } from "./profiles";

export class PendingRejected extends Error {
  constructor(readonly code: "not_active" | "stale_revision" | "bad_evidence" | "already_applied") {
    super(code);
    this.name = "PendingRejected";
  }
}

// Only these kinds can wait for review; notes have their own repository (notes.ts).
const KINDS: ReadonlySet<string> = new Set(["medication", "follow_up", "measurement_task"]);
const STORES = ["profiles", "meta", "consultations", "transcriptRevisions", "candidates"] as const;

type DeferInput = {
  activeProfileId: string;
  record: CandidateRecord;
  // Session-only drafts pass their in-memory transcript; retained drafts are read from storage.
  transcript: TranscriptRevision | null;
};

const pendingOf = (row: unknown, profileId: string, consultationId: string, latestRevision?: number): CandidateRecord | null => {
  const p = CandidateRecord.safeParse(row);
  if (!p.success || p.data.profileId !== profileId || p.data.consultationId !== consultationId) return null;
  if (p.data.state !== "needs_review" || p.data.verification !== null || !KINDS.has(p.data.proposal.kind)) return null;
  const revs = proposalEvidence(p.data.proposal).map((e) => e.revision);
  if (latestRevision !== undefined && revs.some((r) => r !== latestRevision)) return null;
  return p.data;
};

const newestRevision = (r: CandidateRecord) => Math.max(0, ...proposalEvidence(r.proposal).map((e) => e.revision));

// A suggested medication, follow-up or measurement task the user deferred. It is
// stored in `candidates` as needs_review, so it is never a plan, a follow-up or a dose.
export class PendingReviewRepository {
  constructor(private readonly db: IDBDatabase) {}

  async defer({ activeProfileId, record, transcript }: DeferInput): Promise<{ created: boolean }> {
    return transact(this.db, [...STORES], "readwrite", async (t) => {
      const rec = CandidateRecord.safeParse(record);
      if (!rec.success) throw new PendingRejected("bad_evidence");
      const r = rec.data;
      if (r.profileId !== activeProfileId || !(await isActive(t, r.profileId))) throw new PendingRejected("not_active");
      if (r.state !== "needs_review" || r.verification !== null || !KINDS.has(r.proposal.kind)) throw new PendingRejected("bad_evidence");

      const existing = CandidateRecord.safeParse(await request(t.objectStore("candidates").get(r.proposal.id)));
      if (existing.success) {
        if (existing.data.profileId !== r.profileId) throw new PendingRejected("not_active");
        if (existing.data.state === "applied") throw new PendingRejected("already_applied");
      }

      let source: TranscriptRevision | null = transcript;
      const draft = ConsultationDraft.safeParse(await request(t.objectStore("consultations").get(r.consultationId)));
      if (draft.success) {
        if (draft.data.profileId !== r.profileId) throw new PendingRejected("not_active");
        const row = StoredRevision.safeParse(await request(t.objectStore("transcriptRevisions").get([r.consultationId, draft.data.latestRevision])));
        if (!row.success) throw new PendingRejected("stale_revision");
        const { consultationId, profileId, revision, source: src, locale, segments } = row.data;
        source = { consultationId, profileId, revision, source: src, locale, segments };
      }
      if (!source) throw new PendingRejected("bad_evidence");
      if (proposalEvidence(r.proposal).some((e) => e.revision !== source.revision)) throw new PendingRejected("stale_revision");
      if (!ConsultationReview.safeParse({ consultationId: r.consultationId, profileId: r.profileId, transcript: source, candidates: [r] }).success)
        throw new PendingRejected("bad_evidence");

      if (existing.success) {
        // Same suggestion from an older transcript: keep what is stored unless this one is newer.
        if (newestRevision(existing.data) >= source.revision) return { created: false };
      }
      await request(t.objectStore("candidates").put(r));
      return { created: true };
    });
  }

  // Pending rows of one consultation whose evidence all come from `latestRevision`.
  async listPending(profileId: string, consultationId: string, latestRevision: number): Promise<CandidateRecord[]> {
    const rows = await transact(this.db, ["candidates"], "readonly", (t) =>
      request(t.objectStore("candidates").index("profileId").getAll(profileId) as IDBRequest<unknown[]>),
    );
    return rows.flatMap((row) => {
      const p = pendingOf(row, profileId, consultationId, latestRevision);
      return p ? [p] : [];
    });
  }

  // Deletes pending rows of one consultation with evidence from an older revision.
  async dropStale(profileId: string, consultationId: string, latestRevision: number): Promise<number> {
    return transact(this.db, [...STORES], "readwrite", async (t) => {
      if (!(await isActive(t, profileId))) throw new PendingRejected("not_active");
      const rows = await request(t.objectStore("candidates").index("profileId").getAll(profileId) as IDBRequest<unknown[]>);
      let dropped = 0;
      for (const row of rows) {
        const p = pendingOf(row, profileId, consultationId);
        if (!p || !proposalEvidence(p.proposal).some((e) => e.revision < latestRevision)) continue;
        await request(t.objectStore("candidates").delete(p.proposal.id));
        dropped += 1;
      }
      return dropped;
    });
  }

  async discard(profileId: string, proposalId: string): Promise<void> {
    return transact(this.db, [...STORES], "readwrite", async (t) => {
      if (!(await isActive(t, profileId))) throw new PendingRejected("not_active");
      const row = CandidateRecord.safeParse(await request(t.objectStore("candidates").get(proposalId)));
      if (!row.success) return;
      if (row.data.profileId !== profileId) throw new PendingRejected("not_active");
      if (row.data.state === "applied") throw new PendingRejected("already_applied");
      if (pendingOf(row.data, profileId, row.data.consultationId)) await request(t.objectStore("candidates").delete(proposalId));
    });
  }
}
