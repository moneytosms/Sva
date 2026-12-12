"use client";

import { Headphones, Mic } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { UrgentHelp } from "@/components/ayu/UrgentHelp";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { visitReviewCommand } from "@/lib/ayu/navigation";
import { useWalkthroughVoice } from "@/lib/ayu/useWalkthroughVoice";
import type { VisitSummaryGroup } from "@/lib/consultation/visitSummary";
import { urgentSubject, type UrgentSubject } from "@/lib/emergency/subject";
import { useT } from "@/lib/i18n/context";
import { isUrgent } from "@/lib/plan/urgent";
import { speakerLabel } from "./labels";

type Suggestion = VisitSummaryGroup["quotes"][number];
type Review = { queue: Suggestion[]; index: number };
type Props = {
  suggestions: Suggestion[];
  saved: (text: string) => boolean;
  onAdd: (text: string, segmentId: string) => Promise<boolean>;
  saving: boolean;
};

export function SpokenVisitReview({ suggestions, saved, onAdd, saving }: Props) {
  const t = useT();
  const { session: manager } = useProfiles();
  const session = useSession();
  const [review, setReview] = useState<Review | null>(null);
  const [typed, setTyped] = useState("");
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const adding = useRef(false);
  const opener = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const commandId = useId();
  const reviewing = review !== null;
  useReturnFocus(!!review, opener);
  useEffect(() => {
    if (reviewing) heading.current?.focus();
  }, [reviewing]);
  const voice = useWalkthroughVoice(session, manager, "en-IN", (command) => { void run(command); });
  const task = review?.queue[review.index];
  const micBusy = ["requesting", "listening", "paused", "stopping", "transcribing"].includes(voice.phase);
  const playing = voice.playback === "playing" || voice.playback === "loading";

  const readTask = ({ queue, index }: Review) => {
    const item = queue[index];
    return item ? t("walkthrough.reviewRead", {
      position: t("walkthrough.reviewPosition", { current: index + 1, total: queue.length }),
      task: item.text,
      speaker: speakerLabel(item, t),
    }) : t("walkthrough.reviewDone");
  };

  const speak = (text: string) => voice.speak(text, "en-IN");
  const finish = () => {
    voice.cancelRecording();
    voice.stopSpeaking();
    setReview(null);
    setTyped("");
    setUrgent(null);
  };
  const open = () => {
    const queue = suggestions.filter(({ text }) => !saved(text));
    if (!queue.length) return;
    const next = { queue, index: 0 };
    setReview(next);
    speak(readTask(next));
  };

  async function run(raw: string) {
    if (!review || !manager.isCurrent(session)) return;
    if (isUrgent(raw)) {
      voice.stopSpeaking();
      voice.cancelRecording();
      setUrgent(urgentSubject(raw));
      return;
    }
    if (urgent || saving || adding.current) return;
    const command = visitReviewCommand(raw);
    if (command === "close") return finish();
    if (!task) return;
    if (command === "repeat") return speak(readTask(review));
    if (command === "quote") return speak(t("walkthrough.reviewQuote", {
      task: task.text, speaker: speakerLabel(task, t),
    }));
    if (command === "skip") {
      const next = { ...review, index: review.index + 1 };
      setReview(next);
      speak(readTask(next));
      return;
    }
    if (command !== "add") return speak(t("walkthrough.reviewUnknown"));

    adding.current = true;
    try {
      if (!saved(task.text) && !await onAdd(task.text, task.segmentId)) {
        if (manager.isCurrent(session)) speak(t("consultation.summary.taskFailed"));
        return;
      }
      if (!manager.isCurrent(session)) return;
      const next = { ...review, index: review.index + 1 };
      setReview(next);
      speak(`${t("walkthrough.reviewAdded", { task: task.text })} ${readTask(next)}`);
    } finally {
      adding.current = false;
    }
  }

  if (!review) {
    return (
      <button ref={opener} type="button" className="button button-primary" disabled={!suggestions.some(({ text }) => !saved(text))} onClick={open}>
        <Headphones size={18} aria-hidden="true" /> {t("walkthrough.reviewOpen")}
      </button>
    );
  }

  if (urgent) return <UrgentHelp subject={urgent} onBack={finish} />;

  return (
    <section className="card" aria-label={t("walkthrough.reviewTitle")} lang="en-IN">
      <h4 tabIndex={-1} ref={heading}>
        {t("walkthrough.reviewTitle")}
      </h4>
      {task && (
        <>
          <p>
            {t("walkthrough.reviewPosition", { current: review.index + 1, total: review.queue.length })}{" "}
            <q>{task.text}</q> {speakerLabel(task, t)}.
          </p>
          <p className="hint">{t("walkthrough.reviewIntro")}</p>
          <div className="actions">
            <button type="button" className="button" disabled={saving || micBusy} onClick={() => void run("hear the quote")}>{t("walkthrough.playQuote")}</button>
            <button type="button" className="button button-primary" disabled={saving || micBusy} onClick={() => void run("add this task")}>{t("walkthrough.reviewAdd")}</button>
            <button type="button" className="button" disabled={saving || micBusy} onClick={() => void run("skip")}>{t("walkthrough.reviewSkip")}</button>
          </div>
          <p className="hint">{t("walkthrough.playNotice")}</p>
          {micBusy ? (
            <div className="actions">
              {voice.phase === "listening" && <button type="button" className="button" onClick={voice.stopRecording}>{t("walkthrough.stopMic")}</button>}
              <button type="button" className="button" onClick={voice.cancelRecording}>{t("walkthrough.cancelMic")}</button>
            </div>
          ) : (
            <button type="button" className="button" disabled={!voice.ready || saving} onClick={voice.start}>
              <Mic size={18} aria-hidden="true" /> {t("walkthrough.speak")}
            </button>
          )}
          <p className="hint">{t(voice.ready ? "walkthrough.micNotice" : "walkthrough.micDisabled")}</p>
          <details open={!voice.ready || undefined}>
            <summary>{t("ayu.panel.typeInstead")}</summary>
            <form onSubmit={(event) => {
              event.preventDefault();
              if (!typed.trim() || saving) return;
              void run(typed);
              setTyped("");
            }}>
              <label className="field-label" htmlFor={commandId}>{t("walkthrough.typed")}</label>
              <div className="actions">
                <input className="input" id={commandId} maxLength={100} value={typed} onChange={(event) => setTyped(event.target.value)} />
                <button type="submit" className="button" disabled={saving || !typed.trim()}>{t("walkthrough.submit")}</button>
              </div>
            </form>
          </details>
        </>
      )}
      <p className="row-meta ayu-caption" role="status">
        {saving ? t("walkthrough.reviewSaving")
          : voice.phase === "requesting" ? t("walkthrough.micOpening")
          : voice.phase === "listening" ? t("walkthrough.micListening")
          : micBusy ? t("walkthrough.micProcessing")
          : voice.phase === "error" ? t("walkthrough.micFailed")
          : voice.caption?.text ?? (!task ? t("walkthrough.reviewDone") : "")}
      </p>
      <div className="actions">
        {playing && <button type="button" className="button" onClick={voice.stopSpeaking}>{t("walkthrough.playStop")}</button>}
        {voice.playback === "blocked" && <button type="button" className="button" onClick={voice.resume}>{t("walkthrough.playRetry")}</button>}
        {voice.playback === "error" && <p className="hint">{t("walkthrough.playFailed")}</p>}
        <button type="button" className="button" disabled={saving} onClick={finish}>{t("walkthrough.reviewClose")}</button>
      </div>
    </section>
  );
}
