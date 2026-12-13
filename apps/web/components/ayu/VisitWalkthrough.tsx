"use client";

import { Headphones } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import { UrgentHelp } from "./UrgentHelp";
import { checkQuestion } from "@/lib/ayu/ask";
import {
  type CompletionPreview, confirmableTask, matchVisitTask, openVisitTasks,
  visitCommand, type WalkthroughSource, walkthroughSource,
} from "@/lib/ayu/visitWalkthrough";
import { useWalkthroughVoice } from "@/lib/ayu/useWalkthroughVoice";
import { urgentSubject, type UrgentSubject } from "@/lib/emergency/subject";
import { useI18n } from "@/lib/i18n/context";
import { formatDate } from "@/lib/i18n/t";
import { isUrgent } from "@/lib/plan/urgent";
import type { VisitTask } from "@/lib/plan/visitPreparation";
import styles from "./VisitWalkthrough.module.css";

type SourceState = { id: string; value: WalkthroughSource | "loading" };
type Speaker = Extract<WalkthroughSource, { kind: "quote" }>["speaker"];
const attribution = {
  doctor: "walkthrough.doctor", patient: "walkthrough.patient", unknown: "walkthrough.unknown",
} as const satisfies Record<Speaker, string>;

export function VisitWalkthroughLauncher() {
  const { t } = useI18n();
  const session = useSession();
  const [openFor, setOpenFor] = useState<string | null>(null);
  return (
    <>
      <button type="button" className="button button-primary" onClick={() => setOpenFor(session.id)}>
        <Headphones size={19} aria-hidden="true" /> {t("walkthrough.open")}
      </button>
      {openFor === session.id && (
        <VisitWalkthroughSheet onClose={() => setOpenFor(null)} />
      )}
    </>
  );
}

export function VisitWalkthroughSheet({ onClose, readOnOpen = false }: { onClose: () => void; readOnOpen?: boolean }) {
  const session = useSession();
  const { t } = useI18n();
  return (
    <Sheet title={t("walkthrough.title")} icon={<Headphones size={20} aria-hidden="true" />} onClose={onClose}>
      <Walkthrough key={session.id} readOnOpen={readOnOpen} />
    </Sheet>
  );
}

function Walkthrough({ readOnOpen }: { readOnOpen: boolean }) {
  const { active, session: manager, voiceLocale, consultations, changeVisitTask } = useProfiles();
  const session = useSession();
  const { locale, t } = useI18n();
  const tasks = openVisitTasks(active?.visitTasks ?? []);
  const [selected, setSelected] = useState<string | null>(null);
  const current = tasks.find(({ id }) => id === selected) ?? tasks[0];
  const index = current ? tasks.indexOf(current) : -1;
  const latest = useRef<readonly VisitTask[]>([]);
  useEffect(() => { latest.current = active?.visitTasks ?? []; }, [active?.visitTasks]);

  const [source, setSource] = useState<SourceState | null>(null);
  const [preview, setPreview] = useState<CompletionPreview | null>(null);
  const [notice, setNotice] = useState("");
  const [command, setCommand] = useState("");
  const [search, setSearch] = useState("");
  const [allowSemantic, setAllowSemantic] = useState(false);
  const [autoRead, setAutoRead] = useState(readOnOpen);
  const [saving, setSaving] = useState(false);
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const savingRef = useRef(false);
  const lookup = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sourceHeading = useRef<HTMLHeadingElement>(null);
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const markButton = useRef<HTMLButtonElement>(null);
  const voiceCommand = useRef<(raw: string) => void>(null);
  const sectionId = useId();
  const voice = useWalkthroughVoice(session, manager, voiceLocale, (raw) => voiceCommand.current?.(raw));
  useEffect(() => {
    const frame = requestAnimationFrame(() => heading.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      lookup.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (preview) confirmHeading.current?.focus();
  }, [preview]);

  const busyMic = ["requesting", "listening", "paused", "stopping", "transcribing"].includes(voice.phase);
  const sourceValue = source?.id === current?.id ? source?.value : null;
  const spoken = (text: string) => {
    setNotice(text);
    if (autoRead) voice.speak(text, locale);
  };
  const urgentHelp = (statement: string) => {
    lookup.current?.abort();
    voice.stopSpeaking();
    voice.cancelRecording();
    setPreview(null);
    setUrgent(urgentSubject(statement));
  };
  const due = (task: VisitTask) => task.dueDate
    ? t("walkthrough.due", { date: formatDate(new Date(`${task.dueDate}T00:00:00Z`), locale, "UTC") })
    : t("walkthrough.noDue");
  const readTask = (task: VisitTask, at: number) =>
    voice.speak(`${t("walkthrough.position", { current: at + 1, total: tasks.length })}. ${task.text}. ${due(task)}`, locale);
  const readOpeningTask = useEffectEvent(() => {
    if (current) readTask(current, index);
    else voice.speak(t("walkthrough.empty"), locale);
  });
  useEffect(() => {
    if (!readOnOpen) return;
    const frame = requestAnimationFrame(() => readOpeningTask());
    return () => cancelAnimationFrame(frame);
  }, [readOnOpen]);
  const clearLookup = () => {
    lookup.current?.abort();
    lookup.current = null;
  };
  const select = (task: VisitTask, announce: boolean) => {
    clearLookup();
    voice.stopSpeaking();
    setSelected(task.id);
    setSource(null);
    setNotice("");
    if (announce && autoRead) readTask(task, tasks.findIndex(({ id }) => id === task.id));
  };
  const move = (delta: number) => {
    if (preview || !current) return;
    const next = tasks[index + delta];
    if (next) select(next, true);
    else spoken(t(delta < 0 ? "walkthrough.first" : "walkthrough.last"));
  };
  const beginConfirm = (task: VisitTask) => {
    if (savingRef.current || !manager.isCurrent(session)) return;
    clearLookup();
    setNotice("");
    setSelected(task.id);
    setPreview({ id: task.id, text: task.text, dueDate: task.dueDate });
    if (autoRead) voice.speak(t("walkthrough.confirmPrompt", { task: task.text }), locale);
  };
  const cancelConfirm = () => {
    if (savingRef.current) return;
    voice.stopSpeaking();
    setPreview(null);
    setNotice("");
    requestAnimationFrame(() => markButton.current?.focus());
  };
  const confirm = async () => {
    if (!preview || savingRef.current || !manager.isCurrent(session)) return;
    const target = confirmableTask(preview, latest.current);
    if (!target) {
      setPreview(null);
      spoken(t("walkthrough.changed"));
      requestAnimationFrame(() => heading.current?.focus());
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await changeVisitTask(session, { kind: "check", id: target.id, completed: true, expected: preview });
      if (!manager.isCurrent(session)) return;
      setPreview(null);
      setSelected(tasks[index + 1]?.id ?? tasks[index - 1]?.id ?? null);
      setSource(null);
      spoken(t("walkthrough.saved", { task: target.text }));
      requestAnimationFrame(() => heading.current?.focus());
    } catch {
      if (manager.isCurrent(session)) spoken(t("walkthrough.saveError"));
    } finally {
      savingRef.current = false;
      if (manager.isCurrent(session)) setSaving(false);
    }
  };

  const showSource = async () => {
    if (!current || preview || !session.profileId) return;
    clearLookup();
    const controller = new AbortController();
    lookup.current = controller;
    setSource({ id: current.id, value: "loading" });
    setNotice("");
    let result: WalkthroughSource = current.source ? { kind: "missing" } : { kind: "manual" };
    if (current.source && consultations) {
      try {
        const revisions = await manager.guard(session, consultations.revisions(session.profileId, current.source.consultationId));
        result = walkthroughSource(current, revisions, session.profileId);
      } catch {
        // The original text may have been session-only or deleted.
      }
    }
    if (controller.signal.aborted || !manager.isCurrent(session)) return;
    lookup.current = null;
    setSource({ id: current.id, value: result });
    requestAnimationFrame(() => sourceHeading.current?.focus());
    if (!autoRead) return;
    if (result.kind === "quote") voice.speak(result.text, result.locale);
    else spoken(t(result.kind === "manual" ? "walkthrough.manual" : "walkthrough.missing"));
  };

  const findTask = async (query: string, complete: boolean) => {
    if (preview || !query.trim()) return;
    if (isUrgent(query)) return urgentHelp(query);
    clearLookup();
    const controller = new AbortController();
    lookup.current = controller;
    const signal = AbortSignal.any([session.signal, controller.signal]);
    const candidates = tasks;
    setSearch(query);
    setNotice(t("walkthrough.searchBusy"));
    const result = await matchVisitTask(query, candidates, allowSemantic, signal, fetch);
    if (signal.aborted || !manager.isCurrent(session)) return;
    lookup.current = null;
    if (result.kind === "matched") {
      const original = candidates.find(({ id }) => id === result.id);
      const found = original && confirmableTask(original, latest.current);
      if (!found) {
        spoken(t("walkthrough.changed"));
      } else if (complete) {
        beginConfirm(found);
      } else {
        select(found, true);
        setNotice(t("walkthrough.match"));
      }
    } else if (result.kind === "needs_permission") {
      spoken(t("walkthrough.permission"));
    } else if (result.kind === "unavailable") {
      spoken(t("walkthrough.searchUnavailable"));
    } else if (result.kind !== "aborted") {
      spoken(t("walkthrough.noMatch"));
    }
  };

  async function runCommand(raw: string) {
    if (!manager.isCurrent(session) || savingRef.current) return;
    const checked = checkQuestion(raw);
    if (!checked.ok) return spoken(t("walkthrough.unsupported"));
    const action = visitCommand(checked.text);
    if (action.kind === "urgent") return urgentHelp(checked.text);
    if (action.kind === "cancel" && preview) return cancelConfirm();
    if (action.kind === "confirm") {
      if (preview) await confirm();
      else spoken(t("walkthrough.confirmFirst"));
      return;
    }
    if (preview) return spoken(t("walkthrough.confirmPrompt", { task: preview.text }));
    switch (action.kind) {
      case "next": return move(1);
      case "previous": return move(-1);
      case "repeat": if (current) readTask(current, index); return;
      case "source": return showSource();
      case "complete": if (current) beginConfirm(current); return;
      case "find": return findTask(action.query, action.complete);
      case "cancel": clearLookup(); voice.stopSpeaking(); setSource(null); setNotice(""); return;
      default: return spoken(t("walkthrough.unsupported"));
    }
  }
  useEffect(() => {
    voiceCommand.current = (raw) => void runCommand(raw);
  });

  if (urgent) return <UrgentHelp subject={urgent} onBack={() => setUrgent(null)} />;

  return (
    <div className={styles.flow}>
      <p>{t("walkthrough.intro")}</p>
      {preview ? (
        <section className={styles.card} aria-labelledby={`${sectionId}-confirm`}>
          <h4 ref={confirmHeading} tabIndex={-1} id={`${sectionId}-confirm`} aria-describedby={`${sectionId}-prompt`}>{t("walkthrough.confirmTitle")}</h4>
          <p id={`${sectionId}-prompt`}>{t("walkthrough.confirmPrompt", { task: preview.text })}</p>
          <div className={styles.actions}>
            <button type="button" className="button" onClick={cancelConfirm} disabled={saving}>{t("walkthrough.cancel")}</button>
            <button type="button" className="button button-primary" aria-describedby={`${sectionId}-prompt`}
              onClick={() => void confirm()} disabled={saving}>{t("walkthrough.confirm")}</button>
          </div>
        </section>
      ) : (
        <section className={styles.card} aria-labelledby={`${sectionId}-task`}>
          <div aria-live="polite" aria-atomic="true">
            {current && <p className="hint" id={`${sectionId}-position`}>{t("walkthrough.position", { current: index + 1, total: tasks.length })}</p>}
            <h4 id={`${sectionId}-task`} ref={heading} tabIndex={-1}
              aria-describedby={current && `${sectionId}-position ${sectionId}-due`}>{current?.text ?? t("walkthrough.empty")}</h4>
            {current && <p className="hint" id={`${sectionId}-due`}>{due(current)}</p>}
          </div>
          {current && (
            <>
              <div className={styles.actions}>
                <button type="button" className="button" onClick={() => move(-1)}>{t("walkthrough.previous")}</button>
                <button type="button" className="button" onClick={() => move(1)}>{t("walkthrough.next")}</button>
                <button type="button" className="button" onClick={() => readTask(current, index)}>{t("walkthrough.repeat")}</button>
                <button type="button" className="button" aria-controls={`${sectionId}-source`} aria-expanded={!!sourceValue}
                  onClick={() => void showSource()}>{t("walkthrough.source")}</button>
                <button type="button" className="button button-primary" ref={markButton} onClick={() => beginConfirm(current)}>{t("walkthrough.mark")}</button>
              </div>
              <div id={`${sectionId}-source`} hidden={!sourceValue}>
                <h5 ref={sourceHeading} tabIndex={-1} aria-describedby={`${sectionId}-source-copy`}>{t("walkthrough.sourceHeading")}</h5>
                {sourceValue === "loading" && <p role="status">{t("walkthrough.loadingSource")}</p>}
                {sourceValue && sourceValue !== "loading" && (sourceValue.kind === "quote" ? (
                  <>
                    <div id={`${sectionId}-source-copy`}>
                      <p>{t(attribution[sourceValue.speaker])}</p>
                      <blockquote className={styles.quote} lang={sourceValue.locale}>{sourceValue.text}</blockquote>
                    </div>
                    <button type="button" className="button" onClick={() => voice.speak(sourceValue.text, sourceValue.locale)}>{t("walkthrough.playQuote")}</button>
                  </>
                ) : <p id={`${sectionId}-source-copy`}>{t(sourceValue.kind === "manual" ? "walkthrough.manual" : "walkthrough.missing")}</p>)}
              </div>
            </>
          )}
        </section>
      )}
      <p className={styles.status} role="status" aria-atomic="true">{notice}</p>
      {current && !preview && tasks.length > 1 && (
        <label className={styles.field}>
          {t("walkthrough.selection")}
          <select className="select" value={current.id} onChange={(event) => {
            const task = tasks.find(({ id }) => id === event.target.value);
            if (task) select(task, true);
          }}>
            {tasks.map((task, at) => <option key={task.id} value={task.id}>{at + 1}. {task.text}</option>)}
          </select>
        </label>
      )}
      {(current || preview) && (
        <>
          {!preview && (
            <form className={styles.field} onSubmit={(event) => { event.preventDefault(); void findTask(search, false); }}>
              <label className={styles.field}>
                {t("walkthrough.searchLabel")}
                <input className="input" maxLength={240} value={search} onChange={(event) => { clearLookup(); setNotice(""); setSearch(event.target.value); }} />
              </label>
              <label className="choice">
                <input type="checkbox" checked={allowSemantic} onChange={(event) => {
                  clearLookup(); setNotice(""); setAllowSemantic(event.target.checked);
                }} />
                {t("walkthrough.searchConsent")}
              </label>
              <button type="submit" className="button" disabled={!search.trim() || busyMic}>{t("walkthrough.searchButton")}</button>
            </form>
          )}
          <form className={styles.field} onSubmit={(event) => {
            event.preventDefault();
            setCommand("");
            void runCommand(command);
          }}>
            <label className={styles.field}>
              {t("walkthrough.typed")}
              <input className="input" value={command} maxLength={500} disabled={busyMic || saving}
                onChange={(event) => setCommand(event.target.value)} />
            </label>
            {!preview && <p className="hint">{t("walkthrough.examples")}</p>}
            <button type="submit" className="button" disabled={!command.trim() || busyMic || saving}>{t("walkthrough.submit")}</button>
          </form>
          <div className={styles.field}>
            <p className="hint" id={`${sectionId}-mic`}>{t(voice.ready ? "walkthrough.micNotice" : "walkthrough.micDisabled")}</p>
            <div className={styles.actions}>
              {busyMic ? (
                <>
                  {voice.phase === "listening" && <button type="button" className="button" onClick={voice.stopRecording}>{t("walkthrough.stopMic")}</button>}
                  <button type="button" className="button" onClick={voice.cancelRecording}>{t("walkthrough.cancelMic")}</button>
                </>
              ) : (
                <button type="button" className="button" aria-describedby={`${sectionId}-mic`} disabled={!voice.ready || saving}
                  onClick={() => { clearLookup(); setNotice(""); voice.start(); }}>{t("walkthrough.speak")}</button>
              )}
            </div>
            <p role="status" aria-atomic="true" className={styles.status}>
              {voice.phase === "requesting" ? t("walkthrough.micOpening")
                : voice.phase === "listening" ? t("walkthrough.micListening")
                : busyMic ? t("walkthrough.micProcessing")
                : voice.phase === "error" ? t("walkthrough.micFailed") : ""}
            </p>
            {voice.lastCommand && <p lang={voiceLocale} className="hint">{voice.lastCommand}</p>}
          </div>
        </>
      )}
      <label className="choice">
        <input type="checkbox" checked={autoRead} onChange={(event) => {
          setAutoRead(event.target.checked);
          if (!event.target.checked) voice.stopSpeaking();
        }} />
        {t("walkthrough.voiceOptIn")}
      </label>
      <p className="hint">{t("walkthrough.playNotice")}</p>
      {voice.caption && (
        <div>
          <p className="ayu-caption" lang={voice.caption.locale}>{voice.caption.text}</p>
          {["playing", "loading", "blocked"].includes(voice.playback) &&
            <button type="button" className="button" onClick={voice.stopSpeaking}>{t("walkthrough.playStop")}</button>}
          {voice.playback === "blocked" && <button type="button" className="button" onClick={voice.resume}>{t("walkthrough.playRetry")}</button>}
          {voice.playback === "error" && <p role="status">{t("walkthrough.playFailed")}</p>}
        </div>
      )}
    </div>
  );
}
