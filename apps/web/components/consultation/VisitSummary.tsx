"use client";

import type { TranscriptRevision } from "@sva/contracts";
import { CalendarDays, ClipboardList, FileText, FlaskConical, Pill } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isVisitTaskGroup, summarizeVisit, type VisitSummaryGroup } from "@/lib/consultation/visitSummary";
import type { MessageKey } from "@/lib/i18n/messages";
import { useI18n } from "@/lib/i18n/context";
import { useCapability } from "@/lib/status/useCapability";
import { useProfiles, useSession } from "../ProfileProvider";
import { LANG, speakerLabel } from "./labels";
import { SpokenVisitReview } from "./SpokenVisitReview";

type Props = { transcript: TranscriptRevision; consultationAt: string; onShowTranscript: () => void };
const groupIcons = {
  medicines: Pill, followUp: CalendarDays, nextSteps: ClipboardList,
  testToArrange: FlaskConical, medicineCourse: Pill,
} satisfies Record<VisitSummaryGroup["label"], typeof Pill>;
const groupKeys = {
  medicines: "consultation.group.medicines", followUp: "consultation.group.followUp", nextSteps: "consultation.group.nextSteps",
  testToArrange: "consultation.group.testToArrange", medicineCourse: "consultation.group.medicineCourse",
} as const satisfies Record<VisitSummaryGroup["label"], MessageKey>;

export function VisitSummary({ transcript, consultationAt, onShowTranscript }: Props) {
  const { active, changeVisitTask } = useProfiles();
  const session = useSession();
  const { locale, t } = useI18n();
  const canExtract = useCapability().extraction;
  const timezone = active?.timezone ?? "Asia/Kolkata";
  const [result, setResult] = useState<{ transcript: TranscriptRevision; session: typeof session; groups: VisitSummaryGroup[] | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [notice, setNotice] = useState<"" | "added" | "failed">("");
  const [editingTaskKey, setEditingTaskKey] = useState<string | null>(null);
  const [taskDrafts, setTaskDrafts] = useState<Record<string, string>>({});
  const current = result?.transcript === transcript && result.session === session ? result : null;

  useEffect(() => {
    if (!canExtract) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);
    const start = setTimeout(() => {
      void summarizeVisit(transcript, { consultationAt, timezone, sessionId: crypto.randomUUID(), signal }).then(
        (groups) => { if (!signal.aborted) setResult({ transcript, session, groups }); },
        () => { if (!signal.aborted) setResult({ transcript, session, groups: null }); },
      );
    }, 0);
    return () => {
      clearTimeout(start);
      controller.abort();
    };
  }, [canExtract, consultationAt, timezone, session, transcript]);

  const groups = current?.groups?.filter(({ label }) => !isVisitTaskGroup(label)) ?? [];
  const taskGroups = current?.groups?.filter(({ label }) => isVisitTaskGroup(label)) ?? [];
  const saved = (text: string) => active?.visitTasks?.some((task) =>
    task.source?.consultationId === transcript.consultationId && task.text === text) ?? false;
  const confirmTask = async (text: string, segmentId: string) => {
    if (session.signal.aborted || active?.id !== transcript.profileId || savingRef.current) return false;
    savingRef.current = true;
    setSaving(true);
    setNotice("");
    try {
      await changeVisitTask(session, { kind: "add", task: {
        id: crypto.randomUUID(), text, dueDate: null, completed: false,
        source: { consultationId: transcript.consultationId, revision: transcript.revision, segmentId },
      } });
      if (!session.signal.aborted) setNotice("added");
      return !session.signal.aborted;
    } catch {
      if (!session.signal.aborted) setNotice("failed");
      return false;
    } finally {
      savingRef.current = false;
      if (!session.signal.aborted) setSaving(false);
    }
  };

  return (
    <section className="visit-summary" aria-labelledby="visit-summary-title">
      <div className="visit-summary-heading">
        <h3 id="visit-summary-title" className="visit-label">{t("consultation.summary.title")}</h3>
        <button type="button" className="link-button visit-source-link" onClick={onShowTranscript}>
          <FileText size={16} aria-hidden="true" /> {t("consultation.summary.openTranscript")}
        </button>
      </div>
      {groups.length > 0 ? (
          <dl className="visit-summary-quotes">
            {groups.map(({ label, quotes }) => {
              const Icon = groupIcons[label];
              const title = t(groupKeys[label]);
              return (
              <div key={label}>
                <dt className="row-title"><Icon size={18} aria-hidden="true" /> {title}</dt>
                {quotes.map(({ text, speaker, attributionSource, segmentId }) => (
                  <dd key={segmentId + text}>
                    <q lang={LANG[transcript.locale]}>{text}</q>
                    <span className="row-meta">{speakerLabel({ speaker, attributionSource }, t)}</span>
                    {speaker === "unknown" && <span className="visit-attribution">{t("consultation.summary.confirmSpeaker")}</span>}
                  </dd>
                ))}
              </div>
              );
            })}
          </dl>
      ) : taskGroups.length === 0 && (
        <p className="hint" role="status">
          {current?.groups ? t("consultation.summary.none") : !canExtract || current
            ? t("consultation.summary.unavailable")
            : t("consultation.summary.finding")}
        </p>
      )}
      {taskGroups.length > 0 && (
        <section className="visit-task-suggestions" aria-labelledby="suggested-visit-tasks">
          <h3 id="suggested-visit-tasks" className="section-heading">{t("consultation.summary.tasksTitle")}</h3>
          <p className="hint">{t("consultation.summary.tasksHint")}</p>
          {locale === "en-IN" && transcript.locale === "en-IN" && active?.id === transcript.profileId && (
            <SpokenVisitReview
              key={`${session.id}:${transcript.consultationId}:${transcript.revision}`}
              suggestions={taskGroups.flatMap(({ quotes }) => quotes)}
              saved={saved}
              onAdd={confirmTask}
              saving={saving}
            />
          )}
          <ul className="rows">
            {taskGroups.flatMap(({ label, quotes }) => quotes.map(({ text, speaker, attributionSource, segmentId }) => {
              const key = label + segmentId + text;
              const editedText = taskDrafts[key] ?? text;
              const isEditing = editingTaskKey === key;
              const isSaved = saved(editedText) || saved(text);
              return (
                <li className={isSaved ? "row visit-verified" : "row"} key={key}>
                  <span className="row-title">{t(groupKeys[label])}</span>
                  <q lang={LANG[transcript.locale]}>{text}</q>
                  <span className="row-meta">{speakerLabel({ speaker, attributionSource }, t)}</span>
                  {isEditing && (
                    <input
                      type="text"
                      className="input"
                      aria-label={t(groupKeys[label])}
                      value={editedText}
                      maxLength={300}
                      onChange={(e) => setTaskDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                    />
                  )}
                  <div className="actions">
                    {isSaved ? <span className="state state-ready">{t("consultation.summary.added")}</span> : (
                      <>
                        <button type="button" className="button" disabled={saving}
                          onClick={() => setEditingTaskKey(isEditing ? null : key)}>
                          {isEditing ? t("autofillReview.doneEditing") : t("autofillReview.editField")}
                        </button>
                        <button type="button" className="button" disabled={saving || !editedText.trim()} aria-label={t("consultation.summary.confirmAria", { text: editedText })}
                          onClick={() => void confirmTask(editedText.trim(), segmentId)}>{t("consultation.summary.confirm")}</button>
                      </>
                    )}
                  </div>
                </li>
              );
            }))}
          </ul>
          <p className="row-meta" role="status">{notice && t(notice === "added" ? "consultation.summary.taskSaved" : "consultation.summary.taskFailed")}</p>
        </section>
      )}
    </section>
  );
}
