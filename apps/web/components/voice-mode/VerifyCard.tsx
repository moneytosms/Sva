"use client";

// The voice-mode face of field-by-field verification: one question at a time,
// with the words it came from. Tapping and speaking run the same state machine.
import type { TranscriptRevision } from "@sva/contracts";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { UrgentHelp } from "@/components/ayu/UrgentHelp";
import { loadVisitReview } from "@/components/consultation/VisitVerification";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { useWalkthroughVoice } from "@/lib/ayu/useWalkthroughVoice";
import { setActiveVerify, spokenText, verifyText, VoiceVerify, type VerifyView } from "@/lib/consultation/voiceVerify";
import { openDb } from "@/lib/db/idb";
import { urgentSubject, type UrgentSubject } from "@/lib/emergency/subject";
import { useLocale, useT } from "@/lib/i18n/context";
import { type MedField, MED_FIELDS } from "@/lib/plan/medication";
import { isUrgent } from "@/lib/plan/urgent";

type Props = { consultationId?: string; onDone?: () => void };
type Loaded = { key: string; controller: VoiceVerify | null | "failed" };
const noop = () => {};

export function VerifyCard(props: Props) {
  const { session: manager, active, consultations, plans } = useProfiles();
  const session = useSession();
  const t = useT();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // A profile switch gets a new key, so another person's half-checked values never show.
  const key = `${session.id}:${props.consultationId ?? ""}:${attempt}`;
  const profileId = session.profileId;
  const timezone = active?.timezone;

  useEffect(() => {
    if (!profileId || !timezone || !consultations || !plans || active?.id !== profileId) return;
    let live = true;
    const load = async () => {
      const drafts = await manager.guard(session, consultations.list(profileId));
      const draft = props.consultationId ? drafts.find((d) => d.id === props.consultationId) : drafts[0];
      if (!draft) return null;
      const rows = await manager.guard(session, consultations.revisions(profileId, draft.id));
      const row = rows.find((r) => r.revision === draft.latestRevision);
      if (!row) return null;
      const { consultationId, revision, source, locale, segments } = row;
      const transcript: TranscriptRevision = { consultationId, profileId, revision, source, locale, segments };
      const db = await openDb();
      let proposals;
      try {
        const review = await manager.commit(session, () => loadVisitReview(db, transcript, draft.createdAt, timezone));
        // Labeling a speaker makes a new revision, so also match active plans by where their words are.
        const added = (await manager.guard(session, plans.listActive(profileId))).filter((plan) => plan.consultationId === consultationId);
        proposals = review.queue.items.flatMap((item) => {
          const p = item.kind === "medication" && !review.queue.done.includes(item.id) ? review.proposals.get(item.id) : undefined;
          if (p?.kind !== "medication") return [];
          const onPlan = added.some((plan) => plan.provenance.quotes.some((q) => {
            const evidence = MED_FIELDS.includes(q.field as MedField) ? p[q.field as MedField].evidence : null;
            return evidence?.segmentId === q.segmentId && evidence.startChar === q.startChar;
          }));
          return onPlan ? [] : [p];
        });
      } finally {
        db.close();
      }
      if (!proposals.length) return null;
      return new VoiceVerify(transcript, proposals, {
        labelDoctor: async (from, ids) => {
          const next = from.segments.map((s) => ids.includes(s.id) ? { ...s, speaker: "doctor" as const, attributionSource: "user_labeled" as const } : s);
          const saved = await manager.commit(session, (pid) => consultations.addRevision(pid, from.consultationId, from.revision, next));
          return { ...from, revision: saved.revision, segments: saved.segments };
        },
        apply: async (record) =>
          (await manager.commit(session, (pid) => plans.applyMedication({ activeProfileId: pid, record, transcript: null }))).plan,
      });
    };
    load().then(
      (controller) => live && setLoaded({ key, controller }),
      () => live && setLoaded({ key, controller: "failed" }),
    );
    return () => { live = false; };
  }, [key, profileId, timezone, active?.id, consultations, plans, manager, session, props.consultationId]);

  if (!loaded || loaded.key !== key) return <p role="status">{t("consultation.voiceVerify.loading")}</p>;
  if (loaded.controller === "failed") {
    return <div className="card glass-strong stack">
      <p role="alert">{t("consultation.voiceVerify.failed")}</p>
      <button type="button" className="button button-primary" onClick={() => setAttempt((n) => n + 1)}>{t("consultation.voiceVerify.retry")}</button>
    </div>;
  }
  if (!loaded.controller) return <p role="status">{t("consultation.voiceVerify.empty")}</p>;
  return <Question key={key} controller={loaded.controller} onDone={props.onDone} />;
}

function Question({ controller, onDone }: { controller: VoiceVerify; onDone?: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { session: manager, voiceLocale } = useProfiles();
  const session = useSession();
  const view = useSyncExternalStore(controller.subscribe, controller.view, controller.view);
  const voice = useWalkthroughVoice(session, manager, voiceLocale, noop);
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const tapped = useRef(true);
  const done = view.kind === "done";

  // Voice mode must not listen while this card is talking.
  const talking = voice.playback === "loading" || voice.playback === "playing";
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("sva:verify-speaking", { detail: talking }));
    return () => void window.dispatchEvent(new CustomEvent("sva:verify-speaking", { detail: false }));
  }, [talking]);

  useEffect(() => {
    setActiveVerify(controller);
    return () => setActiveVerify(null);
  }, [controller]);

  // Ayu reads the first question and the ones that follow a tap. Spoken answers
  // are read back by the agent loop, so they are not said twice.
  const speak = useCallback(() => voice.speak(spokenText(controller.view(), t, locale), locale), [controller, voice, t, locale]);
  const question = view.kind === "ask" ? `${view.step}:${view.editing}:${view.index}:${view.problem}` : "done";
  useEffect(() => {
    if (!tapped.current) return;
    tapped.current = false;
    speak();
  }, [question, speak]);
  useEffect(() => { if (done) onDone?.(); }, [done, onDone]);

  const tap = (act: () => void | Promise<void>) => () => {
    voice.stopSpeaking();
    tapped.current = true;
    void act();
  };

  if (urgent) return <UrgentHelp subject={urgent} onBack={() => setUrgent(null)} />;
  const words = verifyText(view, t, locale);
  if (view.kind === "done") {
    // Same region name as while asking, so the card does not vanish from assistive tech when it finishes.
    return <section className="card glass-strong stack" aria-label={words.title} aria-live="polite">
      <h2 className="section-heading">{words.title}</h2>
      <p>{words.question}</p>
      {voice.caption && <p className="hint ayu-caption" lang={voice.caption.locale}>{voice.caption.text}</p>}
    </section>;
  }
  return <>
    {voice.caption && <p className="row-title ayu-caption" role="status" lang={voice.caption.locale}>{voice.caption.text}</p>}
    <Ask view={view} words={words} controller={controller} tap={tap} onUrgent={(text) => { voice.stopSpeaking(); setUrgent(urgentSubject(text)); }} />
  </>;
}

type AskProps = {
  view: Extract<VerifyView, { kind: "ask" }>;
  words: ReturnType<typeof verifyText>;
  controller: VoiceVerify;
  tap: (act: () => void | Promise<void>) => () => void;
  onUrgent: (text: string) => void;
};

function Ask({ view, words, controller, tap, onUrgent }: AskProps) {
  const t = useT();
  const field = MED_FIELDS.find((k) => k === view.step);
  return <section className="card glass-strong stack" aria-label={words.title}>
    <p className="hint">{t("consultation.voiceVerify.progress", { index: view.index, total: view.total })}</p>
    {view.quote && <div>
      <span className="chip">{t(view.speaker === "doctor" ? "consultation.speaker.doctor" : view.speaker === "patient" ? "consultation.speaker.patient" : "consultation.speaker.unknown")}</span>
      <p lang={controller.locale}><q className="evidence-quote">{view.quote}</q></p>
    </div>}
    <div aria-live="polite">
      <h2 className="section-heading">{words.title}</h2>
      {words.value && <p className="row-title">{words.value}</p>}
      <p>{words.question}</p>
    </div>
    {words.problem && <p className="notice" role="alert">{words.problem}</p>}
    {view.editing ? <ValueForm key={`${view.index}:${field}`} field={field} controller={controller} tap={tap} onUrgent={onUrgent} /> : (
      <div className="actions">
        <button type="button" className="button button-primary button-large" disabled={view.busy} aria-busy={view.busy} onClick={tap(() => controller.yes())}>{t("consultation.voiceVerify.yes")}</button>
        <button type="button" className="button button-large" disabled={view.busy} onClick={tap(() => controller.no())}>{t("consultation.voiceVerify.no")}</button>
        {(field || view.step === "notSaid") && <button type="button" className="button button-large" disabled={view.busy} onClick={tap(() => controller.edit())}>{t("consultation.voiceVerify.edit")}</button>}
      </div>
    )}
    <button type="button" className="button button-ghost" disabled={view.busy} onClick={tap(() => controller.later())}>{t("consultation.voiceVerify.later")}</button>
  </section>;
}

function ValueForm({ field, controller, tap, onUrgent }: { field: (typeof MED_FIELDS)[number] | undefined } & Pick<AskProps, "controller" | "tap" | "onUrgent">) {
  const t = useT();
  const [value, setValue] = useState("");
  const hint = field === "explicitTimes" ? t("consultation.voiceVerify.hint.times")
    : field === "dose" || field === "strength" ? t("consultation.voiceVerify.hint.quantity") : null;
  return <form className="stack" onSubmit={(e) => {
    e.preventDefault();
    if (isUrgent(value)) return onUrgent(value);
    tap(() => controller.correct(value))();
  }}>
    <label className="field">{t("consultation.voiceVerify.value")}
      <input className="input" type={field === "startDate" ? "date" : "text"} maxLength={200} value={value} onChange={(e) => setValue(e.target.value)} />
    </label>
    {hint && <p className="hint">{hint}</p>}
    <button type="submit" className="button button-primary button-large" disabled={!value.trim()}>{t("consultation.voiceVerify.save")}</button>
  </form>;
}
