"use client";

import { CandidateRecord, evidenceProblem, proposalEvidence, proposalFields, type Proposal, type TranscriptRevision } from "@sva/contracts";
import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { UrgentHelp } from "@/components/ayu/UrgentHelp";
import { FollowUpReceipt } from "@/components/receipt/FollowUpReceipt";
import { MeasurementReceipt } from "@/components/receipt/MeasurementReceipt";
import { MedicationReceipt } from "@/components/receipt/MedicationReceipt";
import { Sheet } from "@/components/ui/Sheet";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { visitReviewCommand } from "@/lib/ayu/navigation";
import { useWalkthroughVoice } from "@/lib/ayu/useWalkthroughVoice";
import { extractRequest, prefill, prefillFollowUp } from "@/lib/consultation/extract";
import { complete, current, defer, recap, reject, restore, resumeDeferred, type ReviewItem } from "@/lib/consultation/reviewQueue";
import { extractLocal } from "@/lib/consultation/rules";
import { openDb, request, transact } from "@/lib/db/idb";
import { PendingReviewRepository } from "@/lib/db/pendingReview";
import { urgentSubject, type UrgentSubject } from "@/lib/emergency/subject";
import { useT } from "@/lib/i18n/context";
import { localDateIn } from "@/lib/plan/dates";
import { candidateRecord } from "@/lib/plan/medication";
import { isUrgent } from "@/lib/plan/urgent";
import { currentMode } from "@/lib/processing/mode";
import { speakerLabel } from "./labels";
import { AutofillReview } from "./review/AutofillReview";
import { type CompareState, PrefillNotice, SourceComparison, useComparedPrefill } from "./SourceComparison";

type Instruction = Exclude<Proposal, { kind: "note" }>;
type Props = { transcript: TranscriptRevision; consultationAt: string; retained: boolean; lang: string };
type Review = Awaited<ReturnType<typeof loadVisitReview>>;
const noop = () => {};

export function reviewAction(raw: string) {
  if (isUrgent(raw)) return "urgent";
  const command = visitReviewCommand(raw);
  const word = raw.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (command === "skip" || word === "later") return "later";
  if (command === "close" || word === "stop") return "close";
  // No affirmative command, including "add this task", can confirm a receipt.
  return null;
}

// The local extractor mints fresh UUIDs. Match saved items within this visit and
// revision by their exact source coordinates, never by medicine name alone.
function sourceKey(p: Instruction) {
  return JSON.stringify([p.kind, ...proposalEvidence(p).map((e) => [e.segmentId, e.revision, e.startChar, e.endChar])]);
}

export async function loadVisitReview(db: IDBDatabase, transcript: TranscriptRevision, at: string, timezone: string) {
  const { profileId, consultationId, revision, segments } = transcript;
  const pending = new PendingReviewRepository(db);
  await pending.dropStale(profileId, consultationId, revision);
  const later = await pending.listPending(profileId, consultationId, revision);
  const saved = await transact(db, ["candidates"], "readonly", (tx) =>
    request(tx.objectStore("candidates").index("profileId").getAll(profileId) as IDBRequest<unknown[]>));
  const texts = new Map(segments.map((s) => [s.id, s.text]));
  const valid = (p: Proposal): p is Instruction => p.kind !== "note" && proposalEvidence(p).length > 0
    && proposalEvidence(p).every((e) => !evidenceProblem(e, revision, texts));
  const applied = new Map<string, Instruction>();
  for (const row of saved) {
    const r = CandidateRecord.safeParse(row);
    if (r.success && r.data.state === "applied" && r.data.consultationId === consultationId
      && r.data.profileId === profileId && valid(r.data.proposal)) {
      applied.set(sourceKey(r.data.proposal), r.data.proposal);
    }
  }
  // Use device rules even in connected mode. No additional upload for a review.
  const result = extractLocal(extractRequest(transcript, crypto.randomUUID(), at, timezone));
  const bySource = new Map<string, Instruction>();
  for (const p of result.candidates) if (valid(p)) bySource.set(sourceKey(p), p);
  for (const { proposal } of later) if (valid(proposal)) bySource.set(sourceKey(proposal), proposal);
  const proposals = new Map<string, Instruction>();
  const items: ReviewItem[] = [];
  for (const [key, suggestion] of bySource) {
    const p = applied.get(key) ?? suggestion;
    proposals.set(p.id, p);
    items.push({
      id: p.id,
      kind: p.kind === "follow_up" ? "followUp" : p.kind === "measurement_task" ? "measurement" : "medication",
      label: (p.kind === "medication" ? p.name.value : p.kind === "follow_up" ? p.date.value : p.metric.value) ?? "",
      uncertain: !!p.uncertainty.length || proposalFields(p).some(([, field]) => field.status === "ambiguous"),
    });
  }
  const queue = restore(items, {
    deferred: later.map(({ proposal }) => proposal.id),
    done: Array.from(applied.values(), (p) => p.id),
    rejected: [],
  });
  return { queue, proposals };
}

async function withDb<T>(work: (db: IDBDatabase) => Promise<T>) {
  const db = await openDb();
  try { return await work(db); } finally { db.close(); }
}

export function VisitVerification(props: Props) {
  const s = useSession();
  const { transcript } = props;
  if (s.profileId !== transcript.profileId || s.signal.aborted) return null;
  // A revision or profile change must also destroy any partially checked receipt.
  return <VisitSession key={`${s.id}:${transcript.consultationId}:${transcript.revision}`} {...props} />;
}

function VisitSession({ transcript, consultationAt, retained, lang }: Props) {
  const t = useT();
  const { active, session: manager, voiceLocale } = useProfiles();
  const session = useSession();
  const timezone = active?.timezone ?? "Asia/Kolkata";
  const [review, setReview] = useState<Review | null>(null);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const [typed, setTyped] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [compare, setCompare] = useState<CompareState | null>(null);
  const sessionOnly = useRef<Review | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useReturnFocus(!!review, opener);
  const source = useRef<HTMLDetailsElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const voice = useWalkthroughVoice(session, manager, voiceLocale, run);
  const item = started && review ? current(review.queue) : null;
  const proposal = item && review?.proposals.get(item.id);
  const live = () => manager.isCurrent(session) && active?.id === transcript.profileId;
  const micBusy = ["requesting", "listening", "paused", "stopping", "transcribing"].includes(voice.phase);
  useEffect(() => { if (started) heading.current?.focus(); }, [started, item?.id, urgent]);
  const compared = useComparedPrefill(compare, setCompare, proposal, transcript.revision);

  async function open() {
    if (busy || !live()) return;
    setError(false);
    if (!retained && sessionOnly.current) {
      setReview(sessionOnly.current);
      return;
    }
    setBusy(true);
    try {
      const loaded = await withDb((db) => manager.commit(session, () => loadVisitReview(db, transcript, consultationAt, timezone)));
      if (live()) setReview(loaded);
    } catch {
      if (live()) setError(true);
    } finally {
      if (live()) setBusy(false);
    }
  }

  function resetControls() {
    voice.cancelRecording();
    voice.stopSpeaking();
    setTyped("");
    setConfirm(false);
    setError(false);
  }
  function close() {
    if (busy) return;
    resetControls();
    setUrgent(null);
    if (!retained) sessionOnly.current = review;
    setCompare(null);
    setReview(null);
    setStarted(false);
  }

  async function move(action: "later" | "reject") {
    if (!proposal || !review || busy || !live() || urgent) return;
    setBusy(true);
    setError(false);
    try {
      // An unretained transcript is explicitly discarded on reload. Do not
      // persist its words in a pending record, even when the person says later.
      if (retained) await withDb((db) => manager.commit(session, async (profileId) => {
        const repository = new PendingReviewRepository(db);
        if (action === "reject") await repository.discard(profileId, proposal.id);
        else await repository.defer({
          activeProfileId: profileId, record: candidateRecord(transcript, proposal, 1, null),
          transcript: null,
        });
      }));
      if (!live()) return;
      resetControls();
      setReview({ ...review, queue: (action === "later" ? defer : reject)(review.queue, proposal.id) });
    } catch {
      if (live()) setError(true);
    } finally {
      if (live()) setBusy(false);
    }
  }

  function run(text: string) {
    if (!live() || !review || !item) return;
    const action = reviewAction(text);
    if (action === "urgent") {
      resetControls();
      setUrgent(urgentSubject(text));
      return;
    }
    if (busy || urgent) return;
    if (action === "close") close();
    else if (action === "later") void move("later");
  }

  const title = t("receipt.visitReview.title");
  const failure = error && <p role="alert">{t("receipt.common.couldntSave")}</p>;
  // Leave the actual opener mounted and focusable during the asynchronous
  // load. Both the shared sheet and the explicit ref can then restore it.
  const trigger = (
    <AutofillReview
      transcript={transcript}
      consultationAt={consultationAt}
      retained={retained}
      lang={lang}
      openerRef={opener}
      sheetBusy={busy}
      onOpenGuidedSheet={() => void open()}
    />
  );
  if (!review) return <>{trigger}{failure}</>;

  const stats = recap(review.queue);
  const summary = t("receipt.visitReview.recap", { count: stats.total, uncertain: stats.uncertain });
  const showSource = () => {
    if (!source.current) return;
    source.current.open = true;
    source.current.scrollIntoView({ block: "start" });
  };
  const common = { transcript, retained, consultationAt, lang, overview: false, onReview: noop, onPendingChange: noop, onShowTranscript: showSource };
  const guided = {
    onBusy: setBusy,
    onComplete: () => {
      if (!live() || !item) return;
      resetControls();
      setReview({ ...review, queue: complete(review.queue, item.id) });
    },
  };

  return <>{trigger}<Sheet title={title} onClose={close}>
    {urgent ? <UrgentHelp subject={urgent} onBack={() => setUrgent(null)} /> : !started ? (
      <>
        <p className="row-title ayu-caption" role="status" aria-live="polite" aria-atomic="true"
          lang={voice.caption?.locale ?? active?.locale ?? "en-IN"}>{voice.caption?.text ?? summary}</p>
        <div className="actions">
          <button type="button" className="button button-primary" onClick={() => { resetControls(); setStarted(true); }}>{t("receipt.visitReview.start")}</button>
          {voice.playback === "playing" || voice.playback === "loading" ?
            <button type="button" className="button" onClick={voice.stopSpeaking}>{t("receipt.read.stop")}</button> :
            <button type="button" className="button" onClick={() => voice.speak(summary, active?.locale ?? "en-IN")}>{t("receipt.read.readAloud")}</button>}
        </div>
        {currentMode() === "connected" && <p className="hint">{t("walkthrough.playNotice")}</p>}
        {voice.playback === "error" && <p role="status">{t("walkthrough.playFailed")}</p>}
        {voice.playback === "blocked" && <button type="button" className="button" onClick={voice.resume}>{t("walkthrough.playRetry")}</button>}
        <SourceComparison transcript={transcript} proposals={review.proposals} lang={lang} value={compare} onChange={setCompare} />
      </>
    ) : item && proposal ? (
      <section key={item.id}>
        <h4 className="section-heading" ref={heading} tabIndex={-1}>
          {t(item.kind === "medication" ? "consultation.item.medicine" : item.kind === "followUp" ? "consultation.item.followUp" : "consultation.item.measurement")}
          {item.label && <> · <span lang={lang}>{item.label}</span></>}
        </h4>
        <div lang={lang}>{[...new Set(proposalEvidence(proposal).map((e) => e.quote))].map((quote) => <q key={quote} className="evidence-quote" style={{ marginInlineEnd: 8 }}>{quote}</q>)}</div>
        {/* replay slot */}
        <details ref={source}>
          <summary>{t("consultation.transcript.title")}</summary>
          {transcript.segments.map((seg) => <div key={seg.id}>
            <span className="hint">{speakerLabel(seg, t)}</span>
            <p data-segment-id={seg.id} lang={lang}>{seg.text}</p>
          </div>)}
        </details>
        <fieldset disabled={busy || micBusy || confirm} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          {proposal.kind === "medication" ? compared.ready ? <>
            <PrefillNotice fromPrescription={compared.fromPrescription} changed={compared.changed} onChooseAgain={() => { resetControls(); setStarted(false); }} />
            <MedicationReceipt {...common} guided={{ ...guided, suggestion: compared.suggestion ?? prefill(proposal) }} />
          </> : <p role="status">{t("receipt.compare.checking")}</p>
            : proposal.kind === "follow_up" ? <FollowUpReceipt {...common} guided={{ ...guided, suggestion: prefillFollowUp(proposal, localDateIn(consultationAt, timezone)) }} />
            : <MeasurementReceipt {...common} guided={{ ...guided, proposal }} />}
        </fieldset>
        {failure}
        {!retained && <p className="hint">{t("receipt.visitReview.sessionOnly")}</p>}
        <div className="actions">
          {confirm ? <>
            <button type="button" className="button button-danger" disabled={busy} onClick={() => void move("reject")}>{t("receipt.visitReview.rejectConfirm")}</button>
            <button type="button" className="button" disabled={busy} onClick={() => setConfirm(false)}>{t("receipt.visitReview.cancel")}</button>
          </> : <>
            <button type="button" className="button" disabled={busy || micBusy} onClick={() => void move("later")}>{t("receipt.visitReview.later")}</button>
            <button type="button" className="button button-ghost" disabled={busy || micBusy} onClick={() => setConfirm(true)}>{t("receipt.visitReview.reject")}</button>
          </>}
        </div>
        {!confirm && <details>
          <summary>{t("receipt.visitReview.commands")}</summary>
          <p className="hint">{t("receipt.visitReview.examples")}</p>
          {micBusy ? <>
            <button type="button" className="button" onClick={voice.stopRecording}>{t("walkthrough.stopMic")}</button>
            <button type="button" className="button" onClick={voice.cancelRecording}>{t("walkthrough.cancelMic")}</button>
          </> : <button type="button" className="button" onClick={voice.start} disabled={busy || !voice.ready}>{t("walkthrough.speak")}</button>}
          <p className="hint">{t(voice.ready ? "walkthrough.micNotice" : "walkthrough.micDisabled")}</p>
          {voice.phase === "error" && <p role="status">{t("walkthrough.micFailed")}</p>}
          <form onSubmit={(e) => { e.preventDefault(); run(typed); setTyped(""); }}>
            <label className="field">{t("walkthrough.typed")}
              <input className="input" maxLength={100} value={typed} disabled={busy || micBusy} onChange={(e) => setTyped(e.target.value)} />
            </label>
            <button className="button" type="submit" disabled={busy || micBusy || !typed.trim()}>{t("walkthrough.submit")}</button>
          </form>
        </details>}
      </section>
    ) : <>
      <h4 className="section-heading" ref={heading} tabIndex={-1}>{t("receipt.visitReview.end", { done: stats.done, deferred: stats.deferred, rejected: stats.rejected })}</h4>
      {stats.deferred > 0 && <button type="button" className="button button-primary" onClick={() => setReview({ ...review, queue: resumeDeferred(review.queue) })}>{t("receipt.visitReview.resume")}</button>}
      <button type="button" className="button" onClick={close}>{t("receipt.visitReview.finish")}</button>
    </>}
  </Sheet></>;
}
