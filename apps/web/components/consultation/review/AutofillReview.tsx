"use client";

import { CandidateRecord, evidenceProblem, proposalEvidence, proposalFields, type Proposal, type TranscriptRevision } from "@sva/contracts";
import { ClipboardCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { type AdviceItem, type ExtractedQuestion, extractReview } from "@/lib/consultation/extract";
import { complete, progress, reject, restore, type ReviewItem, type ReviewQueue } from "@/lib/consultation/reviewQueue";
import { openDb, request, transact } from "@/lib/db/idb";
import { PendingReviewRepository } from "@/lib/db/pendingReview";
import { useT } from "@/lib/i18n/context";
import { candidateRecord, type MedicationProposal } from "@/lib/plan/medication";
import type { FollowUpProposal } from "@/lib/plan/followup";
import { AdviceList } from "./AdviceList";
import styles from "./AutofillReview.module.css";
import { FollowUpReviewCard } from "./FollowUpReviewCard";
import { MedicineReviewCard } from "./MedicineReviewCard";
import { NextQuestionsList } from "./NextQuestionsList";

type Instruction = Exclude<Proposal, { kind: "note" }>;

function sourceKey(p: Instruction) {
  return JSON.stringify([p.kind, ...proposalEvidence(p).map((e) => [e.segmentId, e.revision, e.startChar, e.endChar])]);
}

type LoadedReview = {
  queue: ReviewQueue;
  proposals: Map<string, Instruction>;
  advice: AdviceItem[];
  questions: ExtractedQuestion[];
};

type Props = {
  transcript: TranscriptRevision;
  consultationAt: string;
  retained: boolean;
  lang: string;
  openerRef: React.RefObject<HTMLButtonElement | null>;
  sheetBusy: boolean;
  onOpenGuidedSheet: () => void;
};

export function AutofillReview({
  transcript,
  consultationAt,
  retained,
  lang,
  openerRef,
  sheetBusy,
  onOpenGuidedSheet,
}: Props) {
  const t = useT();
  const { active, session: manager, changePreparedQuestions } = useProfiles();
  const session = useSession();
  const timezone = active?.timezone ?? "Asia/Kolkata";
  const profileName = active?.displayName ?? "";

  const [loaded, setLoaded] = useState<{ key: string; data: LoadedReview } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadKey = `${session.id}:${transcript.consultationId}:${transcript.revision}`;
  const currentData = loaded?.key === loadKey ? loaded.data : null;

  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);

    async function load() {
      const extracted = await extractReview(transcript, {
        sessionId: crypto.randomUUID(),
        consultationAt,
        timezone,
        signal,
      }).catch(() => ({
        place: "device" as const,
        candidates: [] as Proposal[],
        advice: [] as AdviceItem[],
        questions: [] as ExtractedQuestion[],
        offTopicSegmentIds: [] as string[],
        dropped: 0,
        skipped: [] as number[],
      }));
      if (!live || signal.aborted) return;

      const db = await openDb();
      try {
        const { profileId, consultationId, revision, segments } = transcript;
        const pending = new PendingReviewRepository(db);
        await pending.dropStale(profileId, consultationId, revision);
        const later = await pending.listPending(profileId, consultationId, revision);
        const saved = await transact(db, ["candidates"], "readonly", (tx) =>
          request(tx.objectStore("candidates").index("profileId").getAll(profileId) as IDBRequest<unknown[]>),
        );
        if (!live || signal.aborted) return;

        const texts = new Map(segments.map((s) => [s.id, s.text]));
        const valid = (p: Proposal): p is Instruction =>
          p.kind !== "note" &&
          proposalEvidence(p).length > 0 &&
          proposalEvidence(p).every((e) => !evidenceProblem(e, revision, texts));

        const applied = new Map<string, Instruction>();
        for (const row of saved) {
          const r = CandidateRecord.safeParse(row);
          if (
            r.success &&
            r.data.state === "applied" &&
            r.data.consultationId === consultationId &&
            r.data.profileId === profileId &&
            valid(r.data.proposal)
          ) {
            applied.set(sourceKey(r.data.proposal), r.data.proposal);
          }
        }

        const bySource = new Map<string, Instruction>();
        for (const c of extracted.candidates) {
          if (valid(c)) bySource.set(sourceKey(c), c);
        }
        for (const { proposal } of later) {
          if (valid(proposal)) bySource.set(sourceKey(proposal), proposal);
        }

        const proposals = new Map<string, Instruction>();
        const items: ReviewItem[] = [];
        for (const [key, suggestion] of bySource) {
          const p = applied.get(key) ?? suggestion;
          proposals.set(p.id, p);
          items.push({
            id: p.id,
            kind: p.kind === "follow_up" ? "followUp" : p.kind === "measurement_task" ? "measurement" : "medication",
            label: (p.kind === "medication" ? p.name.value : p.kind === "follow_up" ? p.date.value : p.metric.value) ?? "",
            uncertain: !!p.uncertainty.length || proposalFields(p).some(([, f]) => f.status === "ambiguous"),
          });
        }

        const queue = restore(items, {
          deferred: later.map(({ proposal }) => proposal.id),
          done: Array.from(applied.values(), (p) => p.id),
          rejected: [],
        });

        setLoaded({
          key: loadKey,
          data: {
            queue,
            proposals,
            advice: extracted.advice,
            questions: extracted.questions,
          },
        });
      } finally {
        db.close();
        if (live && !signal.aborted) setLoading(false);
      }
    }

    const timer = setTimeout(() => {
      if (live) setLoading(true);
      void load();
    }, 0);

    return () => {
      live = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadKey, transcript, consultationAt, timezone, session.signal]);

  const withDb = async <T,>(work: (db: IDBDatabase) => Promise<T>) => {
    const db = await openDb();
    try {
      return await work(db);
    } finally {
      db.close();
    }
  };

  const handleVerified = (id: string) => {
    if (!currentData) return;
    setLoaded({
      key: loadKey,
      data: { ...currentData, queue: complete(currentData.queue, id) },
    });
  };

  const handleDefer = async (id: string, currentProposal: Instruction) => {
    if (!currentData || busy || session.signal.aborted) return;
    setBusy(true);
    try {
      if (retained) {
        await withDb((db) =>
          manager.commit(session, async (pid) => {
            await new PendingReviewRepository(db).defer({
              activeProfileId: pid,
              record: candidateRecord(transcript, currentProposal, 1, null),
              transcript: null,
            });
          }),
        );
      }
      if (!session.signal.aborted) {
        const proposals = new Map(currentData.proposals);
        proposals.set(id, currentProposal);
        const deferred = currentData.queue.deferred.includes(id)
          ? currentData.queue.deferred
          : [...currentData.queue.deferred, id];
        setLoaded({
          key: loadKey,
          data: { ...currentData, proposals, queue: { ...currentData.queue, deferred } },
        });
      }
    } finally {
      if (!session.signal.aborted) setBusy(false);
    }
  };

  const handleReject = async (id: string) => {
    if (!currentData || busy || session.signal.aborted) return;
    setBusy(true);
    try {
      if (retained) {
        await withDb((db) =>
          manager.commit(session, async (pid) => {
            await new PendingReviewRepository(db).discard(pid, id);
          }),
        );
      }
      if (!session.signal.aborted) {
        setLoaded({
          key: loadKey,
          data: { ...currentData, queue: reject(currentData.queue, id) },
        });
      }
    } finally {
      if (!session.signal.aborted) setBusy(false);
    }
  };

  const handleAddQuestion = async (text: string) => {
    await changePreparedQuestions(session, {
      kind: "add",
      question: { id: crypto.randomUUID(), text, locale: transcript.locale },
    });
  };

  const stats = currentData ? progress(currentData.queue) : { checked: 0, total: 0 };
  const pct = stats.total > 0 ? Math.round((stats.checked / stats.total) * 100) : 0;

  const statusOf = (id: string): "pending" | "verified" | "rejected" | "later" => {
    if (!currentData) return "pending";
    if (currentData.queue.done.includes(id)) return "verified";
    if (currentData.queue.rejected.includes(id)) return "rejected";
    if (currentData.queue.deferred.includes(id)) return "later";
    return "pending";
  };

  const items = currentData?.queue.order.map((id) => currentData.proposals.get(id)).filter((p): p is Instruction => !!p) ?? [];
  const medicines = items.filter((p): p is MedicationProposal => p.kind === "medication");
  const followUps = items.filter((p): p is FollowUpProposal => p.kind === "follow_up");

  return (
    <section className={styles.reviewShell} aria-label={t("autofillReview.title")}>
      <div className={styles.header}>
        <div className={styles.progressWrap}>
          <div className="visit-icon-label">
            <ClipboardCheck size={18} strokeWidth={1.75} aria-hidden="true" />
            <p className={styles.progressText} role="status">
              {stats.total > 0
                ? stats.checked === stats.total
                  ? t("autofillReview.allChecked", { total: stats.total })
                  : t("autofillReview.progress", { checked: stats.checked, total: stats.total })
                : t("autofillReview.title")}
            </p>
          </div>
          {stats.total > 0 && (
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-valuenow={stats.checked}
              aria-valuemin={0}
              aria-valuemax={stats.total}
            >
              <div className={styles.progressFill} style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>
        <button
          ref={openerRef}
          type="button"
          className="button button-primary"
          aria-haspopup="dialog"
          aria-disabled={sheetBusy}
          aria-busy={sheetBusy}
          onClick={onOpenGuidedSheet}
        >
          {t("receipt.visitReview.title")}
        </button>
      </div>

      {loading && !currentData && (
        <p className="hint" role="status">
          {t("autofillReview.loading")}
        </p>
      )}

      {!loading && currentData && items.length === 0 && (
        <p className="hint" role="status">
          {t("autofillReview.empty")}
        </p>
      )}

      {medicines.map((proposal) => (
        <MedicineReviewCard
          key={`${proposal.id}:${transcript.revision}`}
          proposal={proposal}
          transcript={transcript}
          lang={lang}
          profileId={transcript.profileId}
          profileName={profileName}
          status={statusOf(proposal.id)}
          busy={busy}
          onBusy={setBusy}
          onVerified={handleVerified}
          onDefer={handleDefer}
          onReject={handleReject}
        />
      ))}

      {followUps.map((proposal) => (
        <FollowUpReviewCard
          key={`${proposal.id}:${transcript.revision}`}
          proposal={proposal}
          transcript={transcript}
          consultationAt={consultationAt}
          timezone={timezone}
          lang={lang}
          profileId={transcript.profileId}
          status={statusOf(proposal.id)}
          busy={busy}
          onBusy={setBusy}
          onVerified={handleVerified}
          onDefer={handleDefer}
          onReject={handleReject}
        />
      ))}

      {currentData && <AdviceList advice={currentData.advice} lang={lang} />}
      {currentData && (
        <NextQuestionsList
          questions={currentData.questions}
          preparedQuestions={active?.preparedQuestions ?? []}
          lang={lang}
          onAdd={handleAddQuestion}
        />
      )}
    </section>
  );
}
