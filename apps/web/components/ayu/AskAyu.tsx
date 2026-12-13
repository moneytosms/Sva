"use client";

import { FileAudio, HelpCircle, Keyboard, Mic, RotateCcw, SendHorizontal, Square, Volume2, X } from "lucide-react";
import Link from "next/link";
import { cpSlice, type GuideAnswerMatch } from "@sva/contracts";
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
  dayAnswer,
  isKal,
  loadRecords,
  type PendingChoice,
  type Records,
  resolveChoice,
  SUPPORTED,
} from "@/lib/ayu/answer";
import { addDays, type AyuContext, dayFollowUp, liveContext, remember, startContext } from "@/lib/ayu/context";
import { localDateIn } from "@/lib/plan/dates";
import { cloudAvailable, cloudGrant, cloudSpeechHeaders } from "@/lib/voice/cloudSpeech";
import { checkQuestion, commandText, MAX_QUESTION_CHARS, typedQuestion, voiceQuestion } from "@/lib/ayu/ask";
import { askAyuWithGuides } from "@/lib/ayu/guides";
import { askRouted } from "@/lib/ayu/routedAsk";
import { activeGrant } from "@/lib/consent/grants";
import { ayuNavigation, type AyuNavigation } from "@/lib/ayu/navigation";
import { type AyuTask, detectTask } from "@/lib/ayu/tasks";
import type { LocaleCode } from "@/lib/i18n/types";
import { isUrgent } from "@/lib/plan/urgent";
import { type UrgentSubject, urgentSubject } from "@/lib/emergency/subject";
import { isSosCommand } from "@/lib/sos/phrases";
import { prerenderedFor } from "@/lib/voice/phrases";
import { type PlayerState, SpeechPlayer, VOICE_LABEL, type Voice } from "@/lib/voice/player";
import { attachLifecycle, browserDeps, COMMAND, COMMAND_LIMIT_MS, ConsultationRecorder, type Failure } from "@/lib/voice/recorder";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { useProfiles, useSession } from "../ProfileProvider";
import { createBargeIn, getGrantedMicStream, type BargeInHandle } from "@/lib/voice/bargein";
import { useVoiceSettings } from "@/lib/voice/settings";
import { useAyuLevel } from "@/lib/voice/level";
import { useCapability } from "@/lib/status/useCapability";
import { Tooltip } from "../ui/Tooltip";
import { AyuCoachMarks } from "./CoachMarks";
import { AyuHelpSheet } from "./HelpSheet";
import { Suggestions, useSuggestionChips } from "./Suggestions";
import { Sos } from "@/components/sos/Sos";
import { AyuTaskView } from "./tasks/AyuTaskView";
import { UrgentHelp } from "./UrgentHelp";
import styles from "./AskAyuEnhancements.module.css";

type Props = {
  sttReady: boolean;
  ttsReady: boolean;
  onClose: () => void;
  initialQuestion?: string;
  onNavigate?: (navigation: AyuNavigation) => void;
};

type TurnHistory = { id: string; question: string; caption: string; locale: LocaleCode };
type TurnAnswer = Exclude<Answer, { kind: "urgent" }> | {
  kind: "guide"; caption: string; spoken: string; guide: GuideAnswerMatch;
} | {
  // "kal" after a day: yesterday or tomorrow of `date`, chosen by a button press.
  kind: "dayChoice"; caption: string; spoken: string; date: string;
};

type Step =
  | { kind: "ready" }
  | { kind: "thinking"; question: string }
  // `external` names the outside processors that answered (#364); null when Sva answered itself.
  | { kind: "answered"; question: string; answer: TurnAnswer; offline: boolean; external: string[] | null }
  // The approved outside service did not answer. Ayu never falls back on its own; the person chooses.
  | { kind: "routedFailed"; question: string; asked: string }
  | { kind: "task"; turnId: number; task: AyuTask }
  | { kind: "urgent"; subject: UrgentSubject }
  | { kind: "error"; message: string };

const MIC_FAILURE: Record<Failure, MessageKey> = {
  denied: "ayu.panel.mic.denied",
  no_mic: "ayu.panel.mic.noMic",
  unsupported: "ayu.panel.mic.unsupported",
  recorder: "ayu.panel.mic.recorder",
  too_large: "ayu.panel.mic.tooLarge",
  unavailable: "ayu.panel.mic.unavailable",
  no_speech: "ayu.panel.mic.noSpeech",
  too_long: "ayu.panel.mic.tooLong",
  rejected: "ayu.panel.mic.rejected",
  invalid_reply: "ayu.panel.mic.invalidReply",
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
export function AskAyu({ sttReady, ttsReady, onClose, initialQuestion, onNavigate }: Props) {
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
  // The last day Ayu answered, so "what about tomorrow?" can follow it. Dropped with the session.
  const [ctx, setCtx] = useState<AyuContext | null>(null);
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
    return deps ? new ConsultationRecorder(session, (s) => manager.isCurrent(s), voiceLocale, deps, COMMAND, () => cloudGrant(session.profileId, "short_stt")) : null;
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
        speechHeaders: () => cloudSpeechHeaders(session.profileId),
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
  // A profile switch or session end drops the day context with the rest of this session's work.
  useEffect(() => {
    const drop = () => setCtx(null);
    session.signal.addEventListener("abort", drop);
    return () => session.signal.removeEventListener("abort", drop);
  }, [session]);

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

  // Urgent help stops everything: capture, any request and any speech. Without the words the subject is
  // unknown, which hides the active card like a bystander.
  const interrupt = (question?: string) => {
    barge.current?.disarm();
    rec?.cancel();
    stopSpeech();
    ctl.current?.abort();
    ctl.current = null;
    setPending(null);
    setCtx(null);
    lastAnsweredRef.current = null;
    setHistory([]);
    setStep({ kind: "urgent", subject: question ? urgentSubject(question) : "unknown" });
  };

  // Start over: stops speech and any request, then forgets the day, the pending choice and the chat so far.
  const startOver = () => {
    begin();
    setCtx(null);
    setPending(null);
    lastAnsweredRef.current = null;
    setHistory([]);
    setStep({ kind: "ready" });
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

  const present = (question: string, offline: boolean, a: TurnAnswer, external: string[] | null = null) => {
    if (!active) return;
    ctl.current = null;
    setPending(a.kind === "choose" ? { sessionId: session.id, profileId: active.id, options: a.options } : null);
    const previous = lastAnsweredRef.current;
    if (previous) setHistory((prev) => [...prev, previous].slice(-3));
    const answerLocale = a.kind === "guide" ? "en-IN" : locale;
    lastAnsweredRef.current = {
      id: `turn-${++turnIdRef.current}`,
      question,
      caption: ttsReady ? a.spoken : a.caption,
      locale: answerLocale,
    };
    setStep({ kind: "answered", question, answer: a, offline, external });
    setVoice(null);
    if (ttsReady) void player.speak(a.spoken, a.kind === "guide" ? "en-IN" : voiceLocale, session.signal);
    else pulseHappy();
  };

  // Reads this profile's records (read-only) and shows the answer built from them.
  const show = async (
    question: string, offline: boolean, live: () => boolean, make: (r: Records) => Answer, external: string[] | null = null,
  ) => {
    if (!active || !plans || !doses) return;
    try {
      const records = await loadRecords(active.id, plans, doses, consultations);
      if (!live()) return;
      const a = make(records);
      if (a.kind === "urgent") return interrupt(question);
      present(question, offline, a, external);
    } catch {
      if (live()) setStep({ kind: "error", message: askCopy(locale).readFailed });
    }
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

  // The doses of one day, read from this profile's records. No request is made.
  const dayAt = (question: string, date: string) => {
    if (!active) return;
    const { live } = begin();
    setStep({ kind: "thinking", question });
    void show(question, false, live, (r) => dayAnswer(r, active.displayName, date, new Date(), active.timezone, locale));
  };

  // Set only by "Use Sva without it": the person's own choice to answer one question without the outside service.
  const localNext = useRef(false);
  const run = async (question: string) => {
    const localOnce = localNext.current;
    localNext.current = false;
    if (!active || !manager.isCurrent(session)) return;
    // "SOS" only offers the SOS button (inside UrgentHelp); it never starts an alert. It names no one, so the
    // subject is unknown and the card stays hidden until a press.
    if (isSosCommand(question)) return interrupt();
    const checked = checkQuestion(question);
    if (checked.ok && isUrgent(checked.text)) return interrupt(checked.text);
    const task = checked.ok ? detectTask(checked.text) : null;
    if (task) {
      begin();
      // Consecutive typed tasks can share a component type, but never a draft or selection.
      setStep({ kind: "task", turnId: ++turnIdRef.current, task });
      return;
    }
    if (checked.ok && onNavigate && !isUrgent(checked.text)) {
      const navigation = ayuNavigation(checked.text);
      const places = navigation?.kind === "page" && navigation.href.startsWith("/help/places/?");
      if (navigation && (places || locale === "en-IN" || voiceLocale === "en-IN")) {
        begin();
        onNavigate(navigation);
        return;
      }
    }
    if (!plans || !doses) return;
    const waiting = pending;
    if (checked.ok && waiting && !isUrgent(checked.text)) {
      const picked = resolveChoice(waiting, { id: session.id, profileId: active.id }, checked.text);
      if (picked) return select(picked, checked.text);
    }
    // "What about tomorrow?" follows the day Ayu last answered, with no request. Urgent text is never a follow-up.
    if (checked.ok && !isUrgent(checked.text)) {
      const day = dayFollowUp(checked.text);
      if (day || isKal(checked.text)) {
        const current = liveContext(ctx, { sessionId: session.id, profileId: active.id }, Date.now());
        if (!current || current.topic !== "today" || !current.date) {
          setCtx(null);
          begin();
          return present(checked.text, false, { kind: "clarify", caption: askCopy(locale).whichDay, spoken: askCopy(locale).whichDay });
        }
        if (day) return dayAt(checked.text, addDays(current.date, day.offsetDays));
        begin();
        const { yesterdayOrTomorrow } = askCopy(locale);
        return present(checked.text, false, { kind: "dayChoice", caption: yesterdayOrTomorrow, spoken: yesterdayOrTomorrow, date: current.date });
      }
    }
    // A typed question while the mic is on replaces the spoken one; the audio is discarded.
    const { live, signal } = begin();
    if (checked.ok) setStep({ kind: "thinking", question: checked.text });
    // With an intent grant the approved outside service answers (#364). The urgent check above and inside
    // askRouted runs first, and a failure is shown with a choice instead of a silent local answer.
    const intentGrant = localOnce ? null : activeGrant(active.id, "intent");
    const routed = intentGrant ? await askRouted(question, locale, session.id, intentGrant, signal) : null;
    if (routed?.kind === "external_failed") {
      if (live()) setStep({ kind: "routedFailed", question: checked.ok ? checked.text : question, asked: question });
      return;
    }
    const external = routed?.kind === "result" ? routed.processors : null;
    const asked = routed && routed.kind !== "no_grant"
      ? (routed.kind === "result" ? { kind: "result" as const, result: routed.result, offline: false } : routed)
      : await askAyuWithGuides(question, locale, session.id, signal, { fetch: (...a) => fetch(...a) }, !waiting);
    if (asked.kind === "urgent") {
      if (manager.isCurrent(session)) interrupt(question);
      return;
    }
    if (!live()) return;
    if (asked.kind === "aborted") return;
    if (asked.kind === "invalid") return setStep(asked.reason === "empty" ? { kind: "ready" } : { kind: "error", message: askCopy(locale).tooLong(MAX_QUESTION_CHARS) });
    if (asked.kind === "failed") return setStep({ kind: "error", message: askCopy(locale).failed });
    const q = checked.ok ? checked.text : question;
    if (asked.kind === "guide") {
      return present(q, false, {
        kind: "guide", caption: asked.answer.text, spoken: cpSlice(asked.answer.text, 0, 500), guide: asked.answer,
      });
    }
    if (asked.kind === "out_of_corpus" || asked.kind === "guide_unavailable") {
      const caption = asked.kind === "out_of_corpus" ? t("guidesAsk.refusal") : t("guidesAsk.unavailable");
      return present(q, false, { kind: "refusal", caption, spoken: caption });
    }
    // An unclear reply to "which one?" asks again instead of dropping the question.
    const unclear = asked.result.intent === "UNSUPPORTED" && asked.result.slots.reason === "unrecognized";
    if (waiting && unclear) return void show(q, asked.offline, live, () => chooseConsultation(waiting.options, active.displayName, locale, true), external);
    const at = Date.now();
    await show(q, asked.offline, live, (r) => {
      const a = answer(asked.result, r, active.displayName, new Date(), active.timezone, locale, q);
      // Only an answer for today remembers the day; a failed read never reaches this line.
      if (asked.result.intent === "QUERY_TODAY") {
        setCtx(remember(startContext(session.id, active.id, at), { topic: "today", date: localDateIn(new Date(at), active.timezone) }, at));
      }
      return a;
    }, external);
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
      ? { label: t("ayu.panel.requesting.label"), hint: t("ayu.panel.requesting.hint") }
      : phase === "listening"
        ? {
            label: t("voice.listening.label"),
            hint: snap?.autoEndUnavailable
              ? t("voice.listening.manual", { elapsed: clock(elapsed), limit: clock(COMMAND_LIMIT_MS) })
              : t("voice.listening.autoEnd", { elapsed: clock(elapsed), limit: clock(COMMAND_LIMIT_MS) }),
          }
        : phase === "stopping" || phase === "transcribing"
          ? { label: t("ayu.panel.thinking.label"), hint: t("ayu.panel.thinking.preparing") }
          : step.kind === "thinking"
            ? { label: t("ayu.panel.thinking.label"), hint: t("ayu.panel.thinking.checking") }
            : speaking
              ? { label: t("ayu.panel.speaking.label"), hint: t("ayu.panel.speaking.hint") }
              : step.kind === "error"
                ? { label: t("ayu.panel.error.label"), hint: step.message }
                : step.kind === "routedFailed"
                  ? { label: t("ayu.panel.error.label"), hint: t("ayu.panel.routed.failed") }
                : phase === "error" && snap?.failure
                  ? { label: t("ayu.panel.failure.label"), hint: t(MIC_FAILURE[snap.failure]) }
                  : { label: t("ayu.panel.ready.label"), hint: micReady ? t("ayu.panel.ready.hint") : t("ayu.panel.ready.hintNoSpeech") };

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
  // The day the yesterday/tomorrow buttons step from; null unless the current answer is that choice.
  const dayDate = step.kind === "answered" && step.answer.kind === "dayChoice" ? step.answer.date : null;

  return (
    <section id="ask-ayu" className="section ayu-panel" aria-labelledby="ask-ayu-heading">
      <header className="ayu-panel-head">
        <div className="ayu-head-title">
          <h3 id="ask-ayu-heading" className="section-heading">
            {t("ayu.panel.title")}
          </h3>
          <span className="ayu-profile-pill" title={t("ayu.panel.profile.title")}>
            {active.displayName}
          </span>
        </div>
        <div className="ayu-head-actions">
          <Tooltip label={t("ayu.panel.addByVoice")}>
            <Link href="/inbox" className="icon-button" aria-label={t("ayu.panel.addByVoice")} onClick={onClose}>
              <FileAudio size={18} aria-hidden="true" />
            </Link>
          </Tooltip>
          <Tooltip label={t("ayuHelp.tip.help")}>
            <button type="button" className="icon-button" aria-label={t("ayuHelp.openHelp")} onClick={() => setHelpOpen(true)}>
              <HelpCircle size={18} aria-hidden="true" />
            </button>
          </Tooltip>
          <Tooltip label={t("today.sheet.close")}>
            <button type="button" className="icon-button" aria-label={t("today.sheet.close")} onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </Tooltip>
        </div>
      </header>

      {step.kind === "urgent" ? (
        <div className="ayu-body ayu-body-urgent">
          <UrgentHelp subject={step.subject} onBack={() => setStep({ kind: "ready" })} />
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
                  <span className={styles.speakingText}>{t("ayu.panel.speakingPill")}</span>
                </div>
              )}
            </div>

            {step.kind === "ready" && (
              <div className="ayu-ready-extras">
                <AyuCoachMarks />
                {!showInput && (
                  <Suggestions chips={chips} locale={locale} hidden={capturing} disabled={false} onSelect={(q) => void run(q)} />
                )}
                <Sos />
              </div>
            )}

            {(ctx !== null || pending !== null || history.length > 0) && (
              <button type="button" className="link-button" onClick={startOver}>
                {t("ayu.panel.startOver")}
              </button>
            )}

            {history.length > 0 && (
              <details className={styles.history}>
                <summary className={styles.historySummary}>{t("ayu.panel.history", { count: history.length })}</summary>
                <ul className={styles.historyList}>
                  {history.map((item) => (
                    <li key={item.id} className={styles.historyItem}>
                      <p className={styles.historyQuestion}>{item.question}</p>
                      <p className={styles.historyCaption} lang={item.locale}>
                        {item.caption}
                      </p>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {step.kind === "task" && (
              <AyuTaskView key={step.turnId} task={step.task} onDone={() => setStep({ kind: "ready" })} />
            )}

            {(step.kind === "thinking" || step.kind === "answered") && (
              <div className="ayu-turn-area">
                <div className="ayu-you">
                  <span className="ayu-you-label">{t("ayu.panel.you")}</span>
                  <p className="segment-text">{step.question}</p>
                </div>
                {step.kind === "answered" && (
                  <div className="ayu-turn ayu-response" role="region" aria-label={t("ayu.panel.responseLabel")}>
                    <div className="ayu-response-head">
                      <span className="row-title">
                        <Volume2 size={16} aria-hidden="true" /> Ayu
                      </span>
                      {ttsReady && !capturing && !speaking && playing.state !== "blocked" && (
                        <button
                          type="button"
                          className="link-button ayu-replay"
                          onClick={() => void player.speak(step.answer.spoken, step.answer.kind === "guide" ? "en-IN" : voiceLocale, session.signal)}
                        >
                          <RotateCcw size={14} aria-hidden="true" /> {t("ayu.panel.playAgain")}
                        </button>
                      )}
                    </div>
                    {step.external && step.external.length > 0 && (
                      <p className="row-meta">
                        <span className="state state-pending">{t("ayu.panel.routed.place", { names: step.external.join(", ") })}</span>
                      </p>
                    )}
                    <p className="ayu-caption" lang={step.answer.kind === "guide" ? "en-IN" : locale} aria-live="polite">
                      {ttsReady ? step.answer.spoken : step.answer.caption}
                    </p>
                    {ttsReady && step.answer.caption !== step.answer.spoken && !step.answer.spoken.startsWith(step.answer.caption) && (
                      <p className="row-meta" lang={step.answer.kind === "guide" ? "en-IN" : locale}>
                        {step.answer.caption}
                      </p>
                    )}
                    {step.answer.kind === "guide" && (
                      <div className="stack">
                        <p className="hint">{t("guidesAsk.processing")}</p>
                        <p className="row-meta" lang="en-IN">{step.answer.guide.guideTitle}</p>
                        {step.answer.guide.caveat && <p className="notice" lang="en-IN">{step.answer.guide.caveat}</p>}
                        <p className="hint">{t("guidesAsk.verified", { date: step.answer.guide.lastVerified })}</p>
                        <ul className="rows" aria-label={t("guidesAsk.sources")}>
                          {step.answer.guide.sources.map((source) => (
                            <li key={source.url} className="row">
                              <a href={source.url} lang="en-IN" target="_blank" rel="noopener noreferrer">{source.title}</a>
                              <span className="row-meta" lang="en-IN">{source.publisher}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {step.answer.kind === "follow_up" &&
                      step.answer.quotes.map((q) => (
                        <blockquote key={q} className="evidence" lang={locale}>
                          {q}
                        </blockquote>
                      ))}
                    {dayDate !== null && (
                      <div className="inline">
                        <button type="button" className="button" onClick={() => dayAt(step.question, addDays(dayDate, -1))}>
                          {t("ayu.panel.yesterday")}
                        </button>
                        <button type="button" className="button" onClick={() => dayAt(step.question, addDays(dayDate, 1))}>
                          {t("ayu.panel.tomorrow")}
                        </button>
                      </div>
                    )}
                    {step.answer.kind === "choose" && (
                      <ul className="rows">
                        {step.answer.options.map((o, i) => (
                          <li key={o.id} className="row">
                            <button type="button" className="link-button" onClick={() => select(o, o.label)}>
                              {i + 1}. {o.label}
                            </button>
                            {i === 0 && <span className="row-meta">{t("ayu.panel.mostRecent")}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {step.answer.kind === "consultation" && step.answer.consultationId !== "" && (
                      <>
                        <h4 className="field-label">
                          <span className="state state-ready">{t("ayu.panel.verified")}</span>
                        </h4>
                        {step.answer.verified.length === 0 ? (
                          <p className="hint">{t("ayu.panel.noneSaved")}</p>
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
                              <span className="state state-pending">{t("ayu.panel.transcriptHeading")}</span>
                            </h4>
                            <p className="hint">{t("ayu.panel.transcriptNote")}</p>
                            {step.answer.heard.map((h, i) => (
                              <blockquote key={i} className="evidence" lang={locale}>
                                {h}
                              </blockquote>
                            ))}
                            {step.answer.more > 0 && (
                              <p className="hint">{t("ayu.panel.moreLines", { count: step.answer.more })}</p>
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
                        {step.offline && <>{t("ayu.panel.offline")} </>}
                        {playing.message && `${playing.message} `}
                        {voice && VOICE_LABEL[voice]}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
            {step.kind === "routedFailed" && (
              <div className="ayu-turn-area">
                <div className="ayu-you">
                  <span className="ayu-you-label">{t("ayu.panel.you")}</span>
                  <p className="segment-text">{step.question}</p>
                </div>
                <div className="ayu-turn ayu-response" role="region" aria-label={t("ayu.panel.responseLabel")}>
                  <p className="notice" role="status">{t("ayu.panel.routed.failed")}</p>
                  <div className="inline">
                    <button type="button" className="button button-primary" onClick={() => void run(step.asked)}>
                      {t("ayu.panel.routed.retry")}
                    </button>
                    <button type="button" className="button" onClick={() => {
                        localNext.current = true;
                        void run(step.asked);
                      }}>
                      {t("ayu.panel.routed.local")}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
          {onNavigate && locale === "en-IN" && (
            <p className="hint">{t("walkthrough.navigationHint")} {t("walkthrough.reportLinkHint")}</p>
          )}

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
                  {t("ayu.panel.typeQuestion")}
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
                  <button type="submit" className="button button-primary" aria-label={t("ayu.panel.ask")}>
                    <SendHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </span>
              </form>
            )}

            <div className="ayu-dock-bar">
              {micReady && (
                <Tooltip label={typing ? t("ayu.panel.useVoice") : t("ayu.panel.typeInstead")}>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={typing ? t("ayu.panel.useVoice") : t("ayu.panel.typeInstead")}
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
                        <Square size={16} aria-hidden="true" /> {t("inbox.record.stop")}
                      </button>
                    </Tooltip>
                    <Tooltip label={t("inbox.record.cancel")}>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => rec?.cancel()}
                        aria-label={t("inbox.record.cancel")}
                      >
                        <X size={18} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  </>
                ) : capturing ? (
                  <button type="button" className="button ayu-pill" onClick={() => rec?.cancel()} aria-label={t("inbox.record.cancel")}>
                    <X size={16} aria-hidden="true" /> {t("circle.cancel")}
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
                      <Square size={16} aria-hidden="true" /> {t("ayu.panel.stopSpeaking")}
                    </button>
                  </Tooltip>
                ) : playing.state === "blocked" ? (
                  <Tooltip label={t("ayuHelp.tip.play")}>
                    <button type="button" className="button button-primary ayu-pill" onClick={() => void player.resume()}>
                      <Volume2 size={18} aria-hidden="true" /> {t("ayu.panel.playResponse")}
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
                      {t("ayu.panel.speak")}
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
