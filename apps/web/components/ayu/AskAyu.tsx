"use client";

import { FileAudio, HelpCircle, Keyboard, Mic, RotateCcw, SendHorizontal, Square, Volume2, X } from "lucide-react";
import Link from "next/link";
import { AyuAvatar } from "./AyuAvatar";
import { HAPPY_DURATION_MS, mapVoiceToAyuState } from "./AyuState";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  type Answer,
  answer,
  askCopy,
  chooseConsultation,
  type Consult,
  consultationAnswer,
  consultationsOf,
  loadRecords,
  type PendingChoice,
  type Records,
  resolveChoice,
  SUPPORTED,
} from "@/lib/ayu/answer";
import { cloudAvailable, cloudSpeechActive, cloudSpeechHeaders } from "@/lib/voice/cloudSpeech";
import { askAyu, checkQuestion, commandText, MAX_QUESTION_CHARS, typedQuestion, voiceQuestion } from "@/lib/ayu/ask";
import { isUrgent } from "@/lib/plan/urgent";
import { prerenderedFor } from "@/lib/voice/phrases";
import { type PlayerState, SpeechPlayer, VOICE_LABEL, type Voice } from "@/lib/voice/player";
import { attachLifecycle, browserDeps, COMMAND, COMMAND_LIMIT_MS, ConsultationRecorder, type Failure } from "@/lib/voice/recorder";
import { useT } from "@/lib/i18n/context";
import { useProfiles, useSession } from "../ProfileProvider";
import { createBargeIn, getGrantedMicStream, type BargeInHandle } from "@/lib/voice/bargein";
import { useVoiceSettings } from "@/lib/voice/settings";
import { useAyuLevel } from "@/lib/voice/level";
import { useCapability } from "@/lib/status/useCapability";
import { Tooltip } from "../ui/Tooltip";
import { AyuCoachMarks } from "./CoachMarks";
import { AyuHelpSheet } from "./HelpSheet";
import { Suggestions, useSuggestionChips } from "./Suggestions";
import { UrgentHelp } from "./UrgentHelp";
import styles from "./AskAyuEnhancements.module.css";

type Props = { sttReady: boolean; ttsReady: boolean; onClose: () => void; initialQuestion?: string };

type TurnHistory = { id: string; question: string; caption: string };

type Step =
  | { kind: "ready" }
  | { kind: "thinking"; question: string }
  | { kind: "answered"; question: string; answer: Exclude<Answer, { kind: "urgent" }>; offline: boolean }
  | { kind: "urgent" }
  | { kind: "error"; message: string };

const MIC_FAILURE: Record<Failure, string> = {
  denied: "Microphone access was blocked. Allow the microphone for this site in your browser's settings, or type your question.",
  no_mic: "No working microphone was found. Type your question instead.",
  unsupported: "This browser can't record audio here. Type your question instead.",
  recorder: "Recording failed and nothing was kept. Type your question instead.",
  too_large: "The recording got too large and was discarded. Try a shorter question.",
  unavailable: "Speech recognition is unavailable right now. Type your question instead.",
  no_speech: "No speech was heard. Try again or type your question.",
  too_long: "That was longer than 30 seconds and was discarded. Ask a shorter question.",
  rejected: "The voice service could not use that recording. It was discarded. Type your question instead.",
  invalid_reply: "The voice service sent an unexpected reply. Nothing was changed.",
};

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const noopSubscribe = () => () => {};

// Ask Ayu (#19, #20): a typed or spoken question about today's doses, the next
// follow-up or what the doctor said. Answers are read from this profile's verified records only and
// nothing here writes a record. The parent keys this by session, so a profile
// switch unmounts it, which stops capture and audio; the session signal aborts
// any request.
export function AskAyu({ sttReady, ttsReady, onClose, initialQuestion }: Props) {
  const { active, plans, doses, consultations, session: manager, voiceLocale } = useProfiles();
  const session = useSession();
  const t = useT();
  const [step, setStep] = useState<Step>({ kind: "ready" });
  const [history, setHistory] = useState<TurnHistory[]>([]);
  const lastAnsweredRef = useRef<TurnHistory | null>(null);
  const turnIdRef = useRef(0);
  // An inbox question only fills the box; nothing is asked until the user presses Ask.
  const [text, setText] = useState(initialQuestion ?? "");
  // Ayu's "which consultation?" waits here, tied to this session and profile.
  const [pending, setPending] = useState<PendingChoice | null>(null);
  const [playing, setPlaying] = useState<{ state: PlayerState; message: string }>({ state: "idle", message: "" });
  const [voice, setVoice] = useState<Voice | null>(null);
  const cap = useCapability();
  const avatarRef = useRef<SVGSVGElement>(null);
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  // One-shot happy pulse after an answer finishes (#129).
  const [confirmed, setConfirmed] = useState(false);
  const happyTimer = useRef<number | null>(null);
  const wasPlaying = useRef(false);
  const clearHappy = () => {
    if (happyTimer.current !== null) window.clearTimeout(happyTimer.current);
    happyTimer.current = null;
    setConfirmed(false);
  };
  const pulseHappy = () => {
    clearHappy();
    setConfirmed(true);
    happyTimer.current = window.setTimeout(clearHappy, HAPPY_DURATION_MS);
  };
  // Manual stops (Stop speaking, a new turn, urgent help, unmount) are not a finished answer, so no happy pulse.
  const stopSpeech = () => {
    wasPlaying.current = false;
    player.stop();
  };
  const [, setTick] = useState(0);
  const ctl = useRef<AbortController | null>(null);
  const field = useRef<HTMLInputElement>(null);
  // Set when the box is edited after Speak; a late voice result then does not replace it.
  const edited = useRef(false);
  const locale = active?.locale ?? "en-IN";
  const chips = useSuggestionChips();
  const [helpOpen, setHelpOpen] = useState(false);
  const [typing, setTyping] = useState(() => Boolean(initialQuestion));
  const { settings, loaded } = useVoiceSettings();
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  // Barge-in (#122): off for the rest of this panel's life after a self-trigger; the saved setting is untouched.
  const [bargeOff, setBargeOff] = useState(false);
  const [bargeArmed, setBargeArmed] = useState(false);
  const [bargedIn, setBargedIn] = useState(false);
  const [bargeHint, setBargeHint] = useState("");
  const barge = useRef<BargeInHandle | null>(null);
  const bargeStrikes = useRef({ early: 0 });
  // Same opt-in as consultations: cloud only when this tab opted in and the server has a provider.
  const [rec] = useState(() => {
    const base = browserDeps();
    const deps = base && { ...base, vadOptions: () => ({ endSilenceMs: settingsRef.current.endSilenceMs }) };
    return deps ? new ConsultationRecorder(session, (s) => manager.isCurrent(s), voiceLocale, deps, COMMAND, cloudSpeechActive) : null;
  });
  useEffect(() => {
    const ac = new AbortController();
    void cloudAvailable(fetch, ac.signal);
    return () => ac.abort();
  }, []);
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...a) => fetch(...a),
        createAudio: () => new Audio(),
        createUrl: (b) => URL.createObjectURL(b),
        revokeUrl: (u) => URL.revokeObjectURL(u),
        onState: (state, message) => {
          if (state === "idle" && wasPlaying.current) pulseHappy();
          wasPlaying.current = state === "playing";
          setPlaying({ state, message: message ?? "" });
        },
        lookup: prerenderedFor,
        // Only a real element can feed the meter; the device voice reports null, so Ayu holds the static pose.
        onAudioElement: (el) => setAudioEl(typeof HTMLAudioElement !== "undefined" && el instanceof HTMLAudioElement ? el : null),
        speechHeaders: cloudSpeechHeaders,
        preferDeviceVoice: true,
        onVoice: setVoice,
      }),
  );
  const snap = useSyncExternalStore(
    rec?.subscribe ?? noopSubscribe,
    () => rec?.snapshot() ?? null,
    () => null,
  );

  useEffect(() => (rec ? attachLifecycle(rec, window, document) : undefined), [rec]);
  useEffect(
    () => () => {
      wasPlaying.current = false;
      player.stop();
      ctl.current?.abort();
      if (happyTimer.current !== null) window.clearTimeout(happyTimer.current);
    },
    [player],
  );

  const listening = snap?.phase === "listening";
  const micOk = !!rec && sttReady;
  // The mic stream is the recorder's own (no second getUserMedia); barge-in audio is never wired here.
  const micStream = listening ? (rec?.liveStream() ?? null) : null;
  const activeSource = micStream ?? (playing.state === "playing" ? audioEl : null);
  useAyuLevel(avatarRef, activeSource, Boolean(activeSource));

  // Starts a fresh listening turn. Shared by Speak and barge-in; nothing from before it is reused.
  const startListening = () => {
    stopSpeech();
    setStep({ kind: "ready" });
    edited.current = false;
    rec?.reset();
    rec?.begin();
    void rec?.start();
  };

  // Listens for the user talking over Ayu only while she speaks, with the setting on and mic permission already
  // granted. Detect only: the interrupting audio is dropped inside bargein.ts and never reaches the recorder,
  // transcribe or fetch. The words are not kept, so the user repeats the question.
  useEffect(() => {
    if (!loaded || !settings.bargeIn || bargeOff || !micOk || playing.state !== "playing") return;
    let live = true;
    const h = createBargeIn({
      getStream: getGrantedMicStream,
      now: () => performance.now(),
      strikes: bargeStrikes.current,
      onBargeIn: () => {
        if (!live || !manager.isCurrent(session)) return;
        setBargeArmed(false);
        startListening();
        setBargedIn(true);
      },
      onSelfTrigger: () => {
        if (!live || !manager.isCurrent(session)) return;
        setBargeArmed(false);
        setBargeOff(true);
        setBargeHint(t("voice.bargeIn.selfTrigger"));
      },
    });
    barge.current = h;
    void h.arm().then((ok) => live && ok && setBargeArmed(true));
    const off = () => {
      h.disarm();
      setBargeArmed(false);
    };
    window.addEventListener("pagehide", off);
    return () => {
      live = false;
      window.removeEventListener("pagehide", off);
      h.disarm();
      if (barge.current === h) barge.current = null;
      setBargeArmed(false);
    };
    // startListening and t are stable enough per render; re-arming on them would reopen the mic every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing.state, settings.bargeIn, loaded, bargeOff, micOk, session]);
  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, [listening]);

  // Urgent help stops everything: capture, any request and any speech.
  const interrupt = () => {
    barge.current?.disarm();
    rec?.cancel();
    stopSpeech();
    ctl.current?.abort();
    ctl.current = null;
    setPending(null);
    lastAnsweredRef.current = null;
    setHistory([]);
    setStep({ kind: "urgent" });
  };

  // Stops capture, speech and any earlier request, and returns a check that this turn is still the current one.
  const begin = () => {
    barge.current?.disarm();
    setBargedIn(false);
    setBargeHint("");
    rec?.cancel();
    stopSpeech();
    clearHappy();
    ctl.current?.abort();
    const mine = new AbortController();
    ctl.current = mine;
    const live = () => ctl.current === mine && manager.isCurrent(session) && !mine.signal.aborted;
    return { live, signal: AbortSignal.any([session.signal, mine.signal]) };
  };

  // Reads this profile's records (read-only) and shows the answer built from them.
  const show = async (question: string, offline: boolean, live: () => boolean, make: (r: Records) => Answer) => {
    if (!active || !plans || !doses) return;
    let a: Answer;
    try {
      const records = await loadRecords(active.id, plans, doses, consultations);
      if (!live()) return;
      a = make(records);
    } catch {
      if (live()) setStep({ kind: "error", message: askCopy(locale).readFailed });
      return;
    }
    if (a.kind === "urgent") return interrupt();
    ctl.current = null;
    setPending(a.kind === "choose" ? { sessionId: session.id, profileId: active.id, options: a.options } : null);
    const previous = lastAnsweredRef.current;
    if (previous) setHistory((prev) => [...prev, previous].slice(-3));
    lastAnsweredRef.current = {
      id: `turn-${++turnIdRef.current}`,
      question,
      caption: ttsReady ? a.spoken : a.caption,
    };
    setStep({ kind: "answered", question, answer: a, offline });
    setVoice(null);
    // Started by the user's Ask, Stop or option press. Captions are English, so the voice is too.
    if (ttsReady) void player.speak(a.spoken, voiceLocale, session.signal);
    else pulseHappy();
  };

  // A tapped option, or a typed or spoken reply that names exactly one, is resolved here without any request.
  const select = (c: Consult, question: string) => {
    if (!active) return;
    const { live } = begin();
    setStep({ kind: "thinking", question });
    void show(question, false, live, (r) => {
      const now = consultationsOf(r, active.timezone, locale).find((x) => x.id === c.id);
      return now ? consultationAnswer(r, now, active.displayName, locale) : { kind: "clarify", caption: askCopy(locale).gone, spoken: askCopy(locale).gone };
    });
  };

  const run = async (question: string) => {
    if (!active || !plans || !doses) return;
    const checked = checkQuestion(question);
    const waiting = pending;
    if (checked.ok && waiting && !isUrgent(checked.text)) {
      const picked = resolveChoice(waiting, { id: session.id, profileId: active.id }, checked.text);
      if (picked) return select(picked, checked.text);
    }
    // A typed question while the mic is on replaces the spoken one; the audio is discarded.
    const { live, signal } = begin();
    if (checked.ok) setStep({ kind: "thinking", question: checked.text });
    const asked = await askAyu(question, locale, session.id, signal, { fetch: (...a) => fetch(...a) });
    if (asked.kind === "urgent") {
      if (manager.isCurrent(session)) interrupt();
      return;
    }
    if (!live()) return;
    if (asked.kind === "aborted") return;
    if (asked.kind === "invalid") return setStep(asked.reason === "empty" ? { kind: "ready" } : { kind: "error", message: askCopy(locale).tooLong(MAX_QUESTION_CHARS) });
    if (asked.kind === "failed") return setStep({ kind: "error", message: askCopy(locale).failed });
    const q = checked.ok ? checked.text : question;
    // An unclear reply to "which one?" asks again instead of dropping the question.
    const unclear = asked.result.intent === "UNSUPPORTED" && asked.result.slots.reason === "unrecognized";
    if (waiting && unclear) return void show(q, asked.offline, live, () => chooseConsultation(waiting.options, active.displayName, locale, true));
    await show(q, asked.offline, live, (r) => answer(asked.result, r, active.displayName, new Date(), active.timezone, locale, q));
  };

  // A finished command transcript is asked once, then the recorder goes back to idle.
  useEffect(() => {
    if (!rec) return;
    return rec.subscribe((s) => {
      if (s.phase !== "done" || !s.result) return;
      const heard = voiceQuestion(commandText(s.result), edited.current);
      rec.reset();
      if (heard === null) return;
      setText(heard);
      void run(heard);
    });
  });

  if (!active) return null;

  const phase = snap?.phase ?? "idle";
  const capturing = phase === "requesting" || phase === "listening" || phase === "stopping" || phase === "transcribing";
  const speaking = playing.state === "loading" || playing.state === "playing";
  const micReady = micOk;
  const elapsed = rec && snap ? rec.elapsed() : 0;

  const base =
    phase === "requesting"
      ? { label: "Allow microphone access to speak", hint: "Your browser is asking for the microphone. You can type instead." }
      : phase === "listening"
        ? {
            label: t("voice.listening.label"),
            hint: snap?.autoEndUnavailable
              ? t("voice.listening.manual", { elapsed: clock(elapsed), limit: clock(COMMAND_LIMIT_MS) })
              : t("voice.listening.autoEnd", { elapsed: clock(elapsed), limit: clock(COMMAND_LIMIT_MS) }),
          }
        : phase === "stopping" || phase === "transcribing"
          ? { label: "Thinking", hint: "Preparing a reply." }
          : step.kind === "thinking"
            ? { label: "Thinking", hint: "Checking your request." }
            : speaking
              ? { label: "Ayu is speaking", hint: "The answer is shown below." }
              : step.kind === "error"
                ? { label: "Something went wrong", hint: step.message }
                : phase === "error" && snap?.failure
                  ? { label: "Couldn't hear that", hint: MIC_FAILURE[snap.failure] }
                  : { label: "Ready", hint: micReady ? "Type a question or press Speak." : "Type a question. Speaking is not available right now." };

  const strip = bargedIn && (phase === "requesting" || phase === "listening") ? { ...base, label: t("voice.bargeIn.go") } : base;

  const mood = mapVoiceToAyuState({
    phase: step.kind === "thinking" ? "thinking" : phase,
    playerState: playing.state,
    urgent: false,
    offline: cap.state !== "checking" && !cap.stt && !cap.tts,
    confirmed,
    stepError: step.kind === "error",
  });

  const showInput = typing || !micReady;

  return (
    <section id="ask-ayu" className="section ayu-panel" aria-labelledby="ask-ayu-heading">
      <header className="ayu-panel-head">
        <div className="ayu-head-title">
          <h3 id="ask-ayu-heading" className="section-heading">
            Ask Ayu
          </h3>
          <span className="ayu-profile-pill" title="Active profile. Ayu reads only this profile's verified records and changes nothing.">
            {active.displayName}
          </span>
        </div>
        <div className="ayu-head-actions">
          <Tooltip label="Add by voice note or file">
            <Link href="/inbox" className="icon-button" aria-label="Add by voice note or file" onClick={onClose}>
              <FileAudio size={18} aria-hidden="true" />
            </Link>
          </Tooltip>
          <Tooltip label={t("ayuHelp.tip.help")}>
            <button type="button" className="icon-button" aria-label={t("ayuHelp.openHelp")} onClick={() => setHelpOpen(true)}>
              <HelpCircle size={18} aria-hidden="true" />
            </button>
          </Tooltip>
          <Tooltip label="Close">
            <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </Tooltip>
        </div>
      </header>

      {step.kind === "urgent" ? (
        <div className="ayu-body ayu-body-urgent">
          <UrgentHelp onBack={() => setStep({ kind: "ready" })} />
          <AyuAvatar state="concerned" size={64} />
        </div>
      ) : (
        <>
          <div className="ayu-body">
            <div className={listening ? "ayu-stage ayu-stage-live" : "ayu-stage"}>
              <div className={listening ? styles.avatarListening : styles.avatarWrap}>
                <AyuAvatar state={mood} size={96} avatarRef={avatarRef} liveLevel={Boolean(activeSource)} />
              </div>
              <div className="ayu-status" role="status" aria-live="polite">
                <p className="ayu-status-label">
                  {listening && <Mic size={16} aria-hidden="true" />}
                  {strip.label}
                </p>
                <p className="hint ayu-status-hint">
                  {bargeHint || (bargeArmed ? t("voice.bargeIn.micOn") : strip.hint)}
                </p>
              </div>
              {speaking && (
                <div className={styles.speakingPill} aria-hidden="true">
                  <span className={styles.speakingBar} />
                  <span className={styles.speakingBar} />
                  <span className={styles.speakingBar} />
                  <span className={styles.speakingText}>Speaking</span>
                </div>
              )}
            </div>

            {step.kind === "ready" && (
              <div className="ayu-ready-extras">
                <AyuCoachMarks />
                {!showInput && (
                  <Suggestions chips={chips} locale={locale} hidden={capturing} disabled={false} onSelect={(q) => void run(q)} />
                )}
              </div>
            )}

            {history.length > 0 && (
              <details className={styles.history}>
                <summary className={styles.historySummary}>Earlier in this chat ({history.length})</summary>
                <ul className={styles.historyList}>
                  {history.map((item) => (
                    <li key={item.id} className={styles.historyItem}>
                      <p className={styles.historyQuestion}>{item.question}</p>
                      <p className={styles.historyCaption} lang={locale}>
                        {item.caption}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {(step.kind === "thinking" || step.kind === "answered") && (
              <div className="ayu-turn-area">
                <div className="ayu-you">
                  <span className="ayu-you-label">You</span>
                  <p className="segment-text">{step.question}</p>
                </div>
                {step.kind === "answered" && (
                  <div className="ayu-turn ayu-response" role="region" aria-label="Ayu’s response">
                    <div className="ayu-response-head">
                      <span className="row-title">
                        <Volume2 size={16} aria-hidden="true" /> Ayu
                      </span>
                      {ttsReady && !capturing && !speaking && playing.state !== "blocked" && (
                        <button
                          type="button"
                          className="link-button ayu-replay"
                          onClick={() => void player.speak(step.answer.spoken, voiceLocale, session.signal)}
                        >
                          <RotateCcw size={14} aria-hidden="true" /> Play again
                        </button>
                      )}
                    </div>
                    <p className="ayu-caption" lang={locale} aria-live="polite">
                      {ttsReady ? step.answer.spoken : step.answer.caption}
                    </p>
                    {ttsReady && step.answer.caption !== step.answer.spoken && !step.answer.spoken.startsWith(step.answer.caption) && (
                      <p className="row-meta" lang={locale}>
                        {step.answer.caption}
                      </p>
                    )}
                    {step.answer.kind === "follow_up" &&
                      step.answer.quotes.map((q) => (
                        <blockquote key={q} className="evidence" lang={locale}>
                          {q}
                        </blockquote>
                      ))}
                    {step.answer.kind === "choose" && (
                      <ul className="rows">
                        {step.answer.options.map((o, i) => (
                          <li key={o.id} className="row">
                            <button type="button" className="link-button" onClick={() => select(o, o.label)}>
                              {i + 1}. {o.label}
                            </button>
                            {i === 0 && <span className="row-meta">Most recent</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {step.answer.kind === "consultation" && step.answer.consultationId !== "" && (
                      <>
                        <h4 className="field-label">
                          <span className="state state-ready">Verified instructions</span>
                        </h4>
                        {step.answer.verified.length === 0 ? (
                          <p className="hint">None were saved from this consultation.</p>
                        ) : (
                          <ul className="rows">
                            {step.answer.verified.map((v) => (
                              <li key={v.id} className="row">
                                <span className="row-title">{v.title}</span>
                                <span className="row-meta">{v.detail}</span>
                                {v.quotes.map((q) => (
                                  <blockquote key={q} className="evidence row-meta" lang={locale}>
                                    {q}
                                  </blockquote>
                                ))}
                              </li>
                            ))}
                          </ul>
                        )}
                        {step.answer.heard && (
                          <>
                            <h4 className="field-label">
                              <span className="state state-pending">From the transcript, not verified</span>
                            </h4>
                            <p className="hint">Exact words from lines labeled as the doctor. They were not checked against a prescription.</p>
                            {step.answer.heard.map((h, i) => (
                              <blockquote key={i} className="evidence" lang={locale}>
                                {h}
                              </blockquote>
                            ))}
                            {step.answer.more > 0 && (
                              <p className="hint">
                                {step.answer.more} more doctor line{step.answer.more === 1 ? " is" : "s are"} in the transcript.
                              </p>
                            )}
                          </>
                        )}
                      </>
                    )}
                    {step.answer.kind === "today" && step.answer.lines.length > 0 && (
                      <ul className="rows">
                        {step.answer.lines.map((l) => (
                          <li key={l.id} className="row">
                            <span className="row-title">{l.medicine}</span>
                            <span className="state">{l.state}</span>
                            <span className="row-meta">{l.when}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {(step.offline || playing.message || voice) && (
                      <p className="row-meta ayu-response-meta">
                        {step.offline && "Answered on this device. "}
                        {playing.message && `${playing.message} `}
                        {voice && VOICE_LABEL[voice]}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="ayu-dock">
            {showInput && (
              <form
                className="ayu-ask"
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = typedQuestion(field.current, text);
                  setText(q);
                  void run(q);
                }}
              >
                <label className="sr-only" htmlFor="ayu-question">
                  Type your question
                </label>
                <span className="inline">
                  <input
                    id="ayu-question"
                    ref={field}
                    className="input"
                    type="text"
                    autoComplete="off"
                    value={text}
                    onChange={(e) => {
                      edited.current = true;
                      setText(e.target.value);
                    }}
                    placeholder={SUPPORTED[0]}
                  />
                  <button type="submit" className="button button-primary" aria-label="Ask">
                    <SendHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </span>
              </form>
            )}

            <div className="ayu-dock-bar">
              {micReady && (
                <Tooltip label={typing ? "Use voice" : "Type instead"}>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={typing ? "Use voice" : "Type instead"}
                    aria-pressed={typing}
                    onClick={() => {
                      const next = !typing;
                      setTyping(next);
                      if (next) requestAnimationFrame(() => field.current?.focus());
                    }}
                  >
                    {typing ? <Mic size={18} aria-hidden="true" /> : <Keyboard size={18} aria-hidden="true" />}
                  </button>
                </Tooltip>
              )}

              <div className="ayu-dock-primary">
                {listening ? (
                  <>
                    <Tooltip label={t("ayuHelp.tip.stop")}>
                      <button type="button" className="button button-danger ayu-pill" onClick={() => rec?.stop()}>
                        <Square size={16} aria-hidden="true" /> Stop
                      </button>
                    </Tooltip>
                    <Tooltip label="Cancel and discard the audio">
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => rec?.cancel()}
                        aria-label="Cancel and discard the audio"
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  </>
                ) : capturing ? (
                  <button type="button" className="button ayu-pill" onClick={() => rec?.cancel()} aria-label="Cancel and discard the audio">
                    <X size={16} aria-hidden="true" /> Cancel
                  </button>
                ) : speaking ? (
                  <Tooltip label={t("ayuHelp.tip.stopSpeaking")}>
                    <button
                      type="button"
                      className="button ayu-pill"
                      onClick={() => {
                        barge.current?.disarm();
                        stopSpeech();
                      }}
                    >
                      <Square size={16} aria-hidden="true" /> Stop speaking
                    </button>
                  </Tooltip>
                ) : playing.state === "blocked" ? (
                  <Tooltip label={t("ayuHelp.tip.play")}>
                    <button type="button" className="button button-primary ayu-pill" onClick={() => void player.resume()}>
                      <Volume2 size={18} aria-hidden="true" /> Play response
                    </button>
                  </Tooltip>
                ) : (
                  <Tooltip label={t("ayuHelp.tip.speak")}>
                    <button
                      type="button"
                      className="button button-primary ayu-pill"
                      disabled={!micReady}
                      onClick={() => {
                        setBargedIn(false);
                        setTyping(false);
                        startListening();
                      }}
                    >
                      <Mic size={18} strokeWidth={1.75} aria-hidden="true" />
                      Speak
                    </button>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        </>
      )}
      {helpOpen && <AyuHelpSheet locale={locale} onClose={() => setHelpOpen(false)} onAsk={(q) => void run(q)} />}
    </section>
  );
}
