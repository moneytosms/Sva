"use client";

import { FileText, Mic } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import { reportChoice, reportMetadata, reportTestName, type reportLinkRequest } from "@/lib/ayu/reportLink";
import { useWalkthroughVoice } from "@/lib/ayu/useWalkthroughVoice";
import { matchVisitTask, normalizeCommand, openVisitTasks } from "@/lib/ayu/visitWalkthrough";
import type { StoredDocument } from "@/lib/db/documents";
import { urgentSubject, type UrgentSubject } from "@/lib/emergency/subject";
import { useT } from "@/lib/i18n/context";
import { fmtDateLong } from "@/lib/plan/dates";
import type { VisitTask } from "@/lib/plan/visitPreparation";
import { isUrgent } from "@/lib/plan/urgent";
import { UrgentHelp } from "./UrgentHelp";

type Props = {
  initialReport?: StoredDocument;
  initialTask?: VisitTask;
  request?: NonNullable<ReturnType<typeof reportLinkRequest>>;
  onClose: () => void;
};

export function ReportLinkSheet({ initialReport, initialTask, request, onClose }: Props) {
  const t = useT();
  const { active, documents, changeVisitTask, session: manager } = useProfiles();
  const session = useSession();
  const [loaded, setLoaded] = useState<StoredDocument[] | null>(null);
  const [pickedReport, setPickedReport] = useState<StoredDocument | null>(initialReport ?? null);
  const [choice, setChoice] = useState<VisitTask | null>(null);
  const [saved, setSaved] = useState<VisitTask | null>(null);
  const [busy, setBusy] = useState(false);
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const [notice, setNotice] = useState("");
  const [text, setText] = useState("");
  const busyRef = useRef(false);
  const field = useId();
  const voice = useWalkthroughVoice(session, manager, "en-IN", (raw) => { void run(raw); });

  useEffect(() => {
    if (initialReport || !active?.id || !documents) return;
    let live = true;
    void documents.list(active.id, { type: "lab_report" }).then(
      (rows) => { if (live && !session.signal.aborted) setLoaded(rows); },
      () => { if (live && !session.signal.aborted) setLoaded([]); },
    );
    return () => { live = false; };
  }, [active?.id, documents, initialReport, session]);

  const reports = initialReport ? [initialReport] : loaded;
  const preferred = reports?.filter((doc) => reportMetadata(doc).title === request?.report);
  const options = preferred?.length ? preferred : reports;
  const report = pickedReport ?? (options?.length === 1 ? options[0] : null);
  const open = openVisitTasks(active?.visitTasks ?? []);
  const tasks = initialTask ? open.filter(({ id }) => id === initialTask.id) : open;
  const requestedTest = request?.task ? reportTestName(request.task) : null;
  const matchingTasks = requestedTest ? tasks.filter((item) => reportTestName(item.text) === requestedTest) : [];
  const task = choice ?? (initialTask && tasks.length === 1 ? tasks[0] : null)
    ?? (matchingTasks.length === 1 ? matchingTasks[0] : null);

  const name = (doc: StoredDocument) => {
    const meta = reportMetadata(doc);
    const label = meta.title ? t("walkthrough.reportNamed", { test: meta.title }) : t("documents.type.lab_report");
    if (!meta.date) return t("walkthrough.reportUndated", { report: label });
    return t(meta.collected ? "walkthrough.reportCollected" : "walkthrough.reportDated", { report: label, date: fmtDateLong(meta.date) });
  };
  const label = (option: string, i: number) => t("walkthrough.reportChoice", { number: i + 1, name: option });
  const taskName = (option: VisitTask) => option.dueDate
    ? `${option.text}. ${t("walkthrough.due", { date: fmtDateLong(option.dueDate) })}` : option.text;
  const prompt = saved ? t("walkthrough.reportSaved", { task: saved.text })
    : !options ? ""
    : !options.length ? t("walkthrough.reportEmpty")
    : !tasks.length ? t("walkthrough.reportNoTasks")
    : !report ? [t("walkthrough.reportChoose"), ...options.slice(0, 5).map((doc, i) => label(name(doc), i))].join(" ")
    : task ? t("walkthrough.reportConfirm", { report: name(report), task: task.text })
    : [t("walkthrough.reportChooseTask", { report: name(report) }),
        ...tasks.slice(0, 5).map((item, i) => label(taskName(item), i))].join(" ");

  const speakPrompt = useEffectEvent((value: string) => voice.speak(value, "en-IN"));
  useEffect(() => {
    if (!prompt || urgent) return;
    // The user opened this voice sheet or chose an option before each prompt.
    const frame = requestAnimationFrame(() => speakPrompt(prompt));
    return () => cancelAnimationFrame(frame);
  }, [prompt, urgent]);

  const chooseReport = (doc: StoredDocument) => {
    setNotice("");
    setPickedReport(doc);
  };
  const chooseTask = (item: VisitTask) => {
    setNotice("");
    setChoice(item);
  };
  const confirm = async () => {
    if (!report || !task || saved || busyRef.current || !manager.isCurrent(session)) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    try {
      await changeVisitTask(session, {
        kind: "attachReport", id: task.id, reportId: report.id,
        expected: { text: task.text, dueDate: task.dueDate },
      });
      if (manager.isCurrent(session)) setSaved(task);
    } catch {
      if (manager.isCurrent(session)) inform(t("walkthrough.saveError"));
    } finally {
      busyRef.current = false;
      if (manager.isCurrent(session)) setBusy(false);
    }
  };
  const suggest = async () => {
    if (!report || !manager.isCurrent(session) || busyRef.current) return;
    const query = reportMetadata(report).title ?? (request?.task && reportTestName(request.task));
    const candidates = tasks.flatMap((item) => {
      const test = reportTestName(item.text);
      return test ? [{ ...item, text: test }] : [];
    });
    if (!query || !candidates.length) return inform(`${t("walkthrough.reportNoMatch")} ${prompt}`);
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    try {
      const result = await matchVisitTask(query, candidates, true, session.signal, (...args) => fetch(...args));
      if (!manager.isCurrent(session)) return;
      const suggested = result.kind === "matched" ? tasks.find(({ id }) => id === result.id) : undefined;
      if (suggested) chooseTask(suggested);
      else inform(`${t("walkthrough.reportNoMatch")} ${prompt}`);
    } finally {
      busyRef.current = false;
      if (manager.isCurrent(session)) setBusy(false);
    }
  };
  function inform(message: string) {
    setNotice(message);
    voice.speak(message, "en-IN");
  }
  async function run(raw: string) {
    if (!manager.isCurrent(session)) return;
    if (isUrgent(raw)) {
      voice.cancelRecording();
      voice.stopSpeaking();
      setUrgent(urgentSubject(raw));
      return;
    }
    if (busyRef.current) return;
    const command = normalizeCommand(raw);
    if (["cancel", "close"].includes(command)) return onClose();
    if (["repeat", "read again"].includes(command)) return voice.speak(prompt, "en-IN");
    if (saved) return;
    if (command === "confirm" && report && task) return confirm();
    if (command === "suggest a task" && report && !task) return suggest();
    if (!report && options) {
      const index = reportChoice(raw, options.map((doc) => reportMetadata(doc).date));
      if (index !== null) return chooseReport(options[index]);
    } else if (report && !task) {
      const index = reportChoice(raw, tasks.map(({ dueDate }) => dueDate));
      if (index !== null) return chooseTask(tasks[index]);
    }
    inform(t(task ? "walkthrough.reportConfirm" : "walkthrough.reportPrompt", {
      report: report ? name(report) : "", task: task?.text ?? "",
    }));
  }

  const recording = ["requesting", "listening", "paused", "stopping", "transcribing"].includes(voice.phase);
  const canChoose = !busy && !recording;
  return (
    <Sheet title={t("walkthrough.reportLink")} icon={<FileText size={20} aria-hidden="true" />}
      onClose={() => { if (!busyRef.current) onClose(); }}>
      {urgent ? <UrgentHelp subject={urgent} onBack={onClose} /> : (
        <div className="form" lang="en-IN">
          <p className="ayu-caption" role="status">{notice || prompt || t("walkthrough.reportLoading")}</p>
          {voice.playback === "blocked" && <button className="button" type="button" onClick={voice.resume}>{t("walkthrough.playRetry")}</button>}
          {(voice.playback === "playing" || voice.playback === "loading") && (
            <button className="button" type="button" onClick={voice.stopSpeaking}>{t("walkthrough.playStop")}</button>
          )}
          {!saved && options?.length && tasks.length ? (
            <>
              {!report && (
                <ol className="rows">{options.map((doc, i) => (
                  <li key={doc.id}><button className="button" type="button" disabled={!canChoose} onClick={() => chooseReport(doc)}>{label(name(doc), i)}</button></li>
                ))}</ol>
              )}
              {report && !task && (
                <>
                  {reportMetadata(report).title && (
                    <div>
                      <p className="hint">{t("walkthrough.reportPrivacy")}</p>
                      <button className="button" type="button" disabled={!canChoose} onClick={() => void suggest()}>{t("walkthrough.reportSuggest")}</button>
                    </div>
                  )}
                  <ol className="rows">{tasks.map((item, i) => (
                    <li key={item.id}><button className="button" type="button" disabled={!canChoose} onClick={() => chooseTask(item)}>{label(taskName(item), i)}</button></li>
                  ))}</ol>
                </>
              )}
              {report && task && (
                <button className="button button-primary" type="button" disabled={!canChoose}
                  onClick={() => void confirm()}>{t("walkthrough.confirm")}</button>
              )}
              <div className="actions">
                {voice.phase === "listening" && <button className="button" type="button" onClick={voice.stopRecording}>{t("walkthrough.stopMic")}</button>}
                {recording && <button className="button" type="button" onClick={voice.cancelRecording}>{t("walkthrough.cancelMic")}</button>}
                {!recording && voice.ready && <button className="button" type="button" disabled={busy}
                  onClick={voice.start}><Mic size={18} aria-hidden="true" /> {t("walkthrough.speak")}</button>}
              </div>
              <p className="hint" role="status">
                {voice.phase === "listening" ? t("walkthrough.micListening")
                  : voice.phase === "error" ? t("walkthrough.micFailed")
                  : recording ? t("walkthrough.micProcessing")
                  : t(voice.ready ? "walkthrough.micNotice" : "walkthrough.micDisabled")}
              </p>
              <form onSubmit={(event) => {
                event.preventDefault();
                if (!text.trim() || !canChoose) return;
                void run(text);
                setText("");
              }}>
                <label htmlFor={field} className="field-label">{t("walkthrough.typed")}</label>
                <div className="actions">
                  <input id={field} className="input" maxLength={100} value={text} onChange={(event) => setText(event.target.value)} />
                  <button className="button" type="submit" disabled={!canChoose || !text.trim()}>{t("walkthrough.submit")}</button>
                </div>
              </form>
            </>
          ) : null}
          <button className="button" type="button" disabled={busy} onClick={onClose}>
            {t(saved ? "today.sheet.close" : "walkthrough.cancel")}
          </button>
        </div>
      )}
    </Sheet>
  );
}
