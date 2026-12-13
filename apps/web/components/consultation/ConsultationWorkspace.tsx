"use client";

import { ArrowLeft, FileText, Keyboard } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView";
import { createSampleDraft } from "@/lib/consultation/agentTools";
import { MemoryDraftStore } from "@/lib/consultation/memoryStore";
import type { ConsultationDraft, DraftStore, NewDraft } from "@/lib/consultation/model";
import type { PreparedQuestion, PreparedQuestionChange } from "@/lib/consultation/questions";
import { useLocale, useT } from "@/lib/i18n/context";
import type { Session } from "@/lib/session/session";
import { DeleteAction, DeletedNotice } from "../DeleteData";
import { useProfiles, useSession } from "../ProfileProvider";
import type { Voices } from "./speakers/voices";
import { voicesOf } from "./speakers/voices";
import { CloudTranscribePanel } from "./CloudTranscribePanel";
import { ConsultationJourney } from "./ConsultationJourney";
import { formatTime, LANG, LOCALE_NAMES, retentionLabel, sourceLabel } from "./labels";
import { NewTranscriptForm } from "./NewTranscriptForm";
import { RecordConsultation } from "./RecordConsultation";
import { RecoverVisit } from "./RecoverVisit";
import { RemoteExtractPreview } from "./RemoteExtractPreview";
import { ResumeVisitCard } from "./ResumeVisitCard";
import { RecordVisit } from "./RecordVisit";
import { TranscriptEditor } from "./TranscriptEditor";
import { PrepareQuestions } from "./VisitQuestions";
import { VisitRecordings } from "./VisitRecordings";

export function ConsultationWorkspace() {
  const { status, active, consultations, session: manager, changePreparedQuestions } = useProfiles();
  const session = useSession();
  const t = useT();
  if (status === "loading") return <LoadingState lines={3} />;
  if (status === "unavailable" || !consultations)
    return (
      <p className="notice" role="alert">
        {t("consultation.storageUnavailable")}
      </p>
    );
  if (!active)
    return (
      <EmptyState
        title={t("consultation.chooseProfile")}
        body={t("consultationFlow.empty.profileBody")}
        action={<Link href="/">{t("consultation.goToToday")}</Link>}
      />
    );
  // A new session (profile switch) remounts everything and drops session-only drafts.
  return (
    <Workspace
      key={session.id}
      profileId={active.id}
      profileName={active.displayName}
      locale={active.locale}
      repo={consultations}
      session={session}
      isCurrent={(s) => manager.isCurrent(s)}
      questions={active.preparedQuestions ?? []}
      onChangeQuestions={(change) => changePreparedQuestions(session, change)}
    />
  );
}

type WorkspaceProps = {
  profileId: string;
  profileName: string;
  locale: ConsultationDraft["locale"];
  repo: DraftStore;
  session: Session;
  isCurrent: (s: Session) => boolean;
  questions: PreparedQuestion[];
  onChangeQuestions: (change: PreparedQuestionChange) => Promise<void>;
};

function Workspace({ profileId, profileName, locale, repo, session, isCurrent, questions, onChangeQuestions }: WorkspaceProps) {
  const memory = useMemo(() => new MemoryDraftStore(), []);
  const [drafts, setDrafts] = useState<ConsultationDraft[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  // Who-spoke step for a freshly imported diarized transcript. Page memory only.
  const [voices, setVoices] = useState<Voices | null>(null);
  const [error, setError] = useState<"load" | null>(null);
  const t = useT();
  const uiLocale = useLocale();
  const [preparing, setPreparing] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [liveVisitId, setLiveVisitId] = useState<string | null>(null);
  const [transcribeVisitId, setTranscribeVisitId] = useState<string | null>(null);
  const [captureActive, setCaptureActive] = useState(false);
  const [sampleFailed, setSampleFailed] = useState(false);
  const { active, session: manager } = useProfiles();
  const syncedUrl = useRef(false);

  const syncUrl = useCallback((id: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("id", id);
    else url.searchParams.delete("id");
    const next = `${url.pathname}${url.search}${url.hash}`;
    if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(null, "", next);
    }
  }, []);

  const selectDraft = useCallback((id: string | null) => {
    setSelected(id);
    syncUrl(id);
  }, [syncUrl]);

  useEffect(() => {
    let live = true;
    Promise.all([repo.list(profileId), memory.list(profileId)]).then(
      ([kept, temp]) => {
        if (!live) return;
        const sorted = [...temp, ...kept].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setDrafts(sorted);
        if (!syncedUrl.current && typeof window !== "undefined") {
          syncedUrl.current = true;
          const qId = new URLSearchParams(window.location.search).get("id");
          if (qId && sorted.some((d) => d.id === qId)) {
            setSelected(qId);
          } else if (qId) {
            syncUrl(null);
          }
        }
      },
      () => live && setError("load"),
    );
    return () => {
      live = false;
    };
  }, [repo, memory, profileId, version, syncUrl]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const qId = new URLSearchParams(window.location.search).get("id");
      setSelected(qId);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => () => memory.clear(), [memory]);

  const storeFor = (d: ConsultationDraft) => (d.retained ? repo : memory);
  const current = drafts.find((d) => d.id === selected) ?? null;
  const savedDrafts = drafts.filter((d) => d.retained);
  const showManual = manualOpen && !captureActive;
  const refresh = () => {
    setError(null);
    setVersion((v) => v + 1);
  };

  const create = async (input: NewDraft, retain: boolean) => {
    const { draft } = await (retain ? repo : memory).create({
      ...input,
      questions: questions.length ? questions : undefined,
    });
    if (!isCurrent(session)) return;
    selectDraft(draft.id);
    setManualOpen(false);
    setCaptureActive(false);
    refresh();
  };

  const openSample = async () => {
    setSampleFailed(false);
    try {
      const draft = await createSampleDraft({
        profileId, locale, timezone: active?.timezone ?? "Asia/Kolkata", signal: session.signal, drafts: repo,
        commit: (write) => manager.commit(session, write),
      });
      if (!draft || !isCurrent(session)) return;
      selectDraft(draft.id);
      refresh();
    } catch {
      if (isCurrent(session)) setSampleFailed(true);
    }
  };

  return (
    <>
      {!current && !captureActive && <ResumeVisitCard drafts={drafts} onOpen={selectDraft} />}
      {error && <ErrorState onRetry={refresh} />}
      <RecoverVisit profileId={profileId} profileName={profileName} session={session} liveVisitId={liveVisitId}
        onLiveChange={setLiveVisitId} disabled={captureActive} />
      <ConsultationJourney at={current ? 2 : preparing ? 0 : 1} />
      <DeletedNotice />
      {current ? (
        <>
          <div className="actions back-row">
            <button type="button" className="button button-ghost" onClick={() => selectDraft(null)}>
              <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("consultation.backToTranscripts")}
            </button>
          </div>
          <div className="card glass visit-review-shell" style={{ maxWidth: "none" }}>
            <TranscriptEditor
              store={storeFor(current)}
              draft={current}
              profileName={profileName}
              onChanged={refresh}
              voices={voices?.consultationId === current.id ? voices : null}
              onVoicesDone={() => setVoices(null)}
              onQuestionSaved={(updated) => setDrafts((all) => all.map((draft) => draft.id === updated.id ? updated : draft))}
              onDiscarded={() => {
                selectDraft(null);
                refresh();
              }}
            />
          </div>
          <RemoteExtractPreview store={storeFor(current)} draft={current} profileId={profileId} session={session} isCurrent={isCurrent} />
          <CloudTranscribePanel store={storeFor(current)} draft={current} profileId={profileId} session={session} isCurrent={isCurrent}
            onImported={(imported) => { setVoices(voicesOf(current, imported)); refresh(); }} />
        </>
      ) : preparing ? (
        <PrepareQuestions key={locale} questions={questions} onChangeQuestions={onChangeQuestions} locale={locale}
          session={session} isCurrent={isCurrent} onBack={() => setPreparing(false)} />
      ) : (
        <>
          <div className="consultation-entry">
            <div className="consultation-options">
              <RecordConsultation
                key={locale}
                profileId={profileId}
                profileName={profileName}
                locale={locale}
                session={session}
                isCurrent={isCurrent}
                onCreate={create}
                questionCount={questions.length}
                onPrepareQuestions={() => setPreparing(true)}
                onCaptureChange={setCaptureActive}
              />
              <button type="button" className="button button-ghost" disabled={captureActive} onClick={() => void openSample()}>
                {t("consultation.sample.use")}
              </button>
              {sampleFailed && <p className="notice" role="alert">{t("consultation.sample.failed")}</p>}
              <RecordVisit onLiveChange={setLiveVisitId} onTranscribe={setTranscribeVisitId}
                profileId={profileId} profileName={profileName} locale={locale} session={session} isCurrent={isCurrent} disabled={captureActive} />
              <section className="card glass-strong consultation-option consultation-option-manual" aria-labelledby="manual-entry-heading">
                <div className="consultation-option-heading">
                  <span className="consultation-option-icon"><Keyboard size={23} strokeWidth={1.75} aria-hidden="true" /></span>
                  <h2 id="manual-entry-heading" className="section-heading">{t("consultation.enter.title")}</h2>
                </div>
                <button
                  type="button"
                  className="button button-glass button-large consultation-manual-toggle"
                  aria-haspopup="dialog"
                  disabled={captureActive}
                  onClick={() => setManualOpen(true)}
                >
                  {t("consultation.enter.toggle")}
                </button>
              </section>
            </div>
            {showManual && (
              <Sheet title={t("consultation.enter.title")} icon={<Keyboard size={20} strokeWidth={1.75} />} onClose={() => setManualOpen(false)}>
                <NewTranscriptForm profileId={profileId} defaultLocale={locale} onCreate={create} />
              </Sheet>
            )}
            <section className="card glass consultation-saved" aria-labelledby="drafts-heading">
              <h2 id="drafts-heading" className="section-heading">
                {t("consultation.saved.title")}
              </h2>
              {savedDrafts.length === 0 ? (
                <EmptyState
                  icon={<FileText size={28} strokeWidth={1.5} aria-hidden="true" />}
                  title={t("consultation.saved.empty", { name: profileName })}
                  body={t("consultationFlow.empty.savedBody")}
                />
              ) : (
                <ul className="rows">
                  {savedDrafts.map((d) => (
                    <li key={d.id}>
                      <button type="button" className="row row-button" onClick={() => selectDraft(d.id)}>
                        <span className="row-title">
                          {sourceLabel(d, t)} · <span lang={LANG[d.locale]}>{LOCALE_NAMES[d.locale]}</span>
                        </span>
                        <span className="state">{t("consultation.revision", { n: d.latestRevision })}</span>
                        <span className="row-meta">
                          {t("consultation.saved.meta", { retention: retentionLabel(d, t), time: formatTime(d.updatedAt, uiLocale) })}
                        </span>
                      </button>
                      <div className="row-meta row-extra">
                        <DeleteAction scope={{ kind: "consultation", profileId, consultationId: d.id }} label={t("consultation.saved.delete")} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <VisitRecordings profileId={profileId} session={session} isCurrent={isCurrent} questions={questions}
              savedDraftIds={savedDrafts.map((draft) => draft.id)}
              transcribeVisitId={transcribeVisitId} onClearTranscribe={() => setTranscribeVisitId(null)}
              onOpenTranscript={(id) => { selectDraft(id); refresh(); }} />
          </div>
        </>
      )}
    </>
  );
}
