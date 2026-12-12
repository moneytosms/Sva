"use client";

import { Mic, Pause, Play, Square } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { LoadingState } from "@/components/ui/StateView";
import { StepFlow } from "@/components/ui/Steps";
import { BYTES_PER_MINUTE, browserVisitDeps, MIN_FREE_BYTES, VisitCapture, type VisitDeps, type VisitFailure, type VisitSnapshot } from "@/lib/consultation/visitCapture";
import type { LocaleCode } from "@/lib/db/profiles";
import { VISIT_LIMIT_MS } from "@/lib/db/visitAudio";
import { useLocale, useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Session } from "@/lib/session/session";
import { formatTime, LANG, LOCALE_NAMES } from "./labels";
import { clock, notifyVisitsChanged, useVisitRepo } from "./VisitRecordings";

type Props = {
  profileId: string;
  profileName: string;
  locale: LocaleCode;
  session: Session;
  isCurrent: (s: Session) => boolean;
  disabled?: boolean;
};

const FAILURE_KEYS: Record<VisitFailure, MessageKey> = {
  not_attested: "consultation.visit.failure.interrupted",
  denied: "consultation.visit.failure.denied",
  no_mic: "consultation.visit.failure.noMic",
  unsupported: "consultation.visit.failure.unsupported",
  no_space: "consultation.visit.failure.noSpace",
  storage: "consultation.visit.failure.storage",
};

export function minutesFromSpace(freeBytes: number | null): number | null {
  if (freeBytes === null) return null;
  return Math.min(VISIT_LIMIT_MS / 60_000, Math.max(0, Math.floor((freeBytes - MIN_FREE_BYTES) / BYTES_PER_MINUTE)));
}

// Only the consent press calls this, so no microphone is requested before it.
export function agreeAndStart(session: Session, isCurrent: (s: Session) => boolean, profileId: string, locale: LocaleCode, deps: VisitDeps) {
  const capture = new VisitCapture(session, isCurrent, profileId, locale, deps);
  capture.attest(true);
  return { capture, started: capture.start() };
}

// Leaving the screen must free the microphone. A recording keeps what it has; a start still
// waiting for permission has nothing to keep.
export function releaseCapture(capture: VisitCapture | null): Promise<void> {
  if (!capture) return Promise.resolve();
  return capture.snapshot().phase === "requesting" ? capture.discard() : capture.stop();
}

export function VisitSetup({ locale, onLocale, minutes }: { locale: LocaleCode; onLocale: (l: LocaleCode) => void; minutes: number | null }) {
  const t = useT();
  return (
    <>
      <div className="field">
        <label className="field-label" htmlFor="visit-language">{t("consultation.record.consent.language")}</label>
        <select id="visit-language" className="select" value={locale} onChange={(e) => onLocale(e.target.value as LocaleCode)}>
          {Object.entries(LOCALE_NAMES).map(([code, label]) => (
            <option key={code} lang={LANG[code as LocaleCode]} value={code}>{label}</option>
          ))}
        </select>
      </div>
      <p className="notice">{t("consultation.visit.onDevice")}</p>
      {minutes !== null && <p className="row-meta">{t("consultation.visit.spaceLeft", { n: minutes })}</p>}
    </>
  );
}

type RecorderProps = {
  snap: VisitSnapshot;
  profileName: string;
  locale: LocaleCode;
  onPause: () => void;
  onResume: () => void;
  onJoined: () => void;
  onAgree: () => void;
  onStop: () => void;
  onDiscard: () => void;
};

export function VisitRecorderView({ snap, profileName, locale, onPause, onResume, onJoined, onAgree, onStop, onDiscard }: RecorderProps) {
  const t = useT();
  if (snap.phase === "requesting")
    return (
      <>
        <p className="record-state" role="status">{t("consultation.record.status.waiting")}</p>
        <div className="actions">
          <button type="button" className="button button-ghost" onClick={onDiscard}>{t("consultation.record.cancel")}</button>
        </div>
      </>
    );
  const paused = snap.phase === "paused";
  // A new person has not agreed yet: the consent press comes back before Resume does.
  const needsConsent = paused && !snap.attested;
  return (
    <>
      <div className="record-status">
        <p className="record-state" role="status">
          {!paused && <span className="record-dot" aria-hidden="true" />}
          {paused ? t("consultation.record.status.paused") : t("consultation.record.status.recording")}
        </p>
        <p className="record-time">{clock(snap.elapsedMs)}</p>
        <p className="record-limit">{t("consultation.record.status.limitOf", { limit: clock(VISIT_LIMIT_MS) })}</p>
      </div>
      <dl className="consent-facts">
        <div>
          <dt>{t("consultation.record.consent.profile")}</dt>
          <dd>{profileName}</dd>
        </div>
        <div>
          <dt>{t("consultation.record.consent.language")}</dt>
          <dd><span lang={LANG[locale]}>{LOCALE_NAMES[locale]}</span></dd>
        </div>
        <div>
          <dt>{t("consultation.record.consent.audio")}</dt>
          <dd>{t("consultation.visit.onDeviceShort")}</dd>
        </div>
      </dl>
      {snap.minutesLeft !== null && <p className="row-meta">{t("consultation.visit.spaceLeft", { n: snap.minutesLeft })}</p>}
      {paused && snap.failure === "no_space" && <p className="notice" role="alert">{t("consultation.visit.lowStorage")}</p>}
      {paused && snap.failure === "storage" && <p className="notice" role="alert">{t("consultation.visit.saveError")}</p>}
      {needsConsent ? (
        <>
          <p className="notice" role="alert">{t("consultation.visit.joinedPrompt")}</p>
          <div className="actions">
            <button type="button" className="button button-primary button-large" onClick={onAgree}>{t("consultation.visit.agree")}</button>
            <button type="button" className="button button-glass" onClick={onStop}>{t("consultation.visit.stop")}</button>
            <button type="button" className="button button-ghost" onClick={onDiscard}>{t("consultation.visit.discard")}</button>
          </div>
        </>
      ) : (
        <div className="actions">
          {paused ? (
            <button type="button" className="button button-glass" onClick={onResume}>
              <Play size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("consultation.record.resume")}
            </button>
          ) : (
            <button type="button" className="button button-glass" onClick={onPause}>
              <Pause size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("consultation.record.pause")}
            </button>
          )}
          <button type="button" className="button button-glass" onClick={onJoined}>{t("consultation.visit.joined")}</button>
          <button type="button" className="button button-primary button-large" onClick={onStop}>
            <Square size={16} strokeWidth={2} aria-hidden="true" />
            {t("consultation.visit.stop")}
          </button>
          <button type="button" className="button button-ghost" onClick={onDiscard}>{t("consultation.visit.discard")}</button>
        </div>
      )}
    </>
  );
}

export function DiscardConfirm({ startedAt, elapsedMs, onConfirm, onCancel }: { startedAt: string; elapsedMs: number; onConfirm: () => void; onCancel: () => void }) {
  const t = useT();
  const uiLocale = useLocale();
  return (
    <>
      <p className="notice" role="alert">
        {t("consultation.visit.discardConfirm", { time: formatTime(startedAt, uiLocale), length: clock(elapsedMs) })}
      </p>
      <div className="actions">
        <button type="button" className="button button-danger" onClick={onConfirm}>{t("consultation.visit.discardYes")}</button>
        <button type="button" className="button button-glass" onClick={onCancel}>{t("consultation.record.cancel")}</button>
      </div>
    </>
  );
}

function VisitSheet({ profileId, profileName, locale, session, isCurrent, onClose }: Omit<Props, "disabled"> & { onClose: () => void }) {
  const repo = useVisitRepo();
  const t = useT();
  const deps = useMemo(() => (repo ? browserVisitDeps(repo) : null), [repo]);
  const [language, setLanguage] = useState<LocaleCode>(locale);
  const [step, setStep] = useState(0);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [capture, setCapture] = useState<VisitCapture | null>(null);
  const [startedAt, setStartedAt] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [closeHint, setCloseHint] = useState(false);
  const [, setTick] = useState(0);
  const live = useRef<VisitCapture | null>(null);

  const snap = capture?.snapshot() ?? null;
  const phase = snap?.phase ?? "idle";

  useEffect(() => () => void releaseCapture(live.current).then(notifyVisitsChanged), []);

  useEffect(() => {
    if (!deps) return;
    let open = true;
    deps.estimate().then(
      (e) => {
        if (open && isCurrent(session)) setMinutes(minutesFromSpace(e.usage === undefined || e.quota === undefined ? null : e.quota - e.usage));
      },
      () => undefined,
    );
    return () => {
      open = false;
    };
  }, [deps, session, isCurrent]);

  useEffect(() => {
    if (!capture) return;
    const redraw = () => setTick((n) => n + 1);
    const off = capture.subscribe(redraw);
    const id = window.setInterval(redraw, 500);
    return () => {
      off();
      window.clearInterval(id);
    };
  }, [capture]);

  const active = phase === "recording" || phase === "paused";

  const agree = () => {
    if (!deps) return;
    const next = agreeAndStart(session, isCurrent, profileId, language, deps);
    live.current = next.capture;
    setStartedAt(new Date().toISOString());
    setCapture(next.capture);
    // A start cancelled while waiting for permission removes its row only when it settles.
    void next.started.then(notifyVisitsChanged);
  };
  const discard = () => {
    if (!capture) return;
    void capture.discard().then(notifyVisitsChanged);
    onClose();
  };
  const stop = () => {
    setConfirming(false);
    setCloseHint(false);
    void capture?.stop().then(notifyVisitsChanged);
  };
  // A stray tap on the backdrop must not end a recording.
  const close = () => {
    if (active) setCloseHint(true);
    else if (phase === "requesting") discard();
    else onClose();
  };

  return (
    <Sheet title={t("consultation.visit.title")} icon={<Mic size={20} strokeWidth={1.75} />} onClose={close}>
      {!repo ? (
        <LoadingState lines={2} />
      ) : !deps ? (
        <p className="notice" role="alert">{t("consultation.visit.failure.unsupported")}</p>
      ) : !snap || phase === "idle" ? (
        <>
          <StepFlow
            steps={[t("consultation.visit.languagePrompt"), t("consultation.visit.consentPrompt")]}
            currentIndex={step}
            onBack={() => setStep(0)}
            onNext={step === 0 ? () => setStep(1) : agree}
            nextLabel={step === 0 ? undefined : t("consultation.visit.agree")}
          >
            {step === 0 && <VisitSetup locale={language} onLocale={setLanguage} minutes={minutes} />}
          </StepFlow>
          <div className="sheet-actions">
            <button type="button" className="button button-ghost" onClick={onClose}>{t("consultation.record.consent.notNow")}</button>
          </div>
        </>
      ) : confirming ? (
        <DiscardConfirm startedAt={startedAt} elapsedMs={snap.elapsedMs} onConfirm={discard} onCancel={() => setConfirming(false)} />
      ) : phase === "stopped" ? (
        <>
          <p className="notice" role="status">{t("consultation.visit.saved", { length: clock(snap.elapsedMs) })}</p>
          <div className="actions">
            <button type="button" className="button button-primary button-large" onClick={onClose}>{t("consultation.visit.done")}</button>
          </div>
        </>
      ) : phase === "error" ? (
        <>
          <p className="notice" role="alert">{t(snap.failure ? FAILURE_KEYS[snap.failure] : "consultation.visit.failure.interrupted")}</p>
          <div className="actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                live.current = null;
                setCapture(null);
                setStep(0);
                notifyVisitsChanged();
              }}
            >
              {t("consultation.record.tryAgain")}
            </button>
          </div>
        </>
      ) : (
        <>
          <VisitRecorderView
            snap={snap}
            profileName={profileName}
            locale={language}
            onPause={() => {
              setCloseHint(false);
              void capture?.pause("paused");
            }}
            onResume={() => {
              setCloseHint(false);
              void capture?.resume();
            }}
            onJoined={() => {
              setCloseHint(false);
              void capture?.pause("participant_joined");
            }}
            onAgree={() => capture?.attest(true)}
            onStop={stop}
            onDiscard={phase === "requesting" ? discard : () => setConfirming(true)}
          />
          {closeHint && <p className="notice" role="alert">{t("consultation.visit.closeHint")}</p>}
        </>
      )}
    </Sheet>
  );
}

export function RecordVisit({ disabled, ...props }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <section className="card glass-strong consultation-option">
      <button type="button" className="button button-glass button-large" aria-haspopup="dialog" disabled={disabled} onClick={() => setOpen(true)}>
        <Mic size={20} strokeWidth={1.75} aria-hidden="true" />
        {t("consultation.visit.open")}
      </button>
      {open && <VisitSheet {...props} onClose={() => setOpen(false)} />}
    </section>
  );
}
