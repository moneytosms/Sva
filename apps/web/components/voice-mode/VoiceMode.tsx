"use client";

import "./extra";
import { ArrowLeft, Mic, SendHorizontal, Square } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AyuAvatar } from "@/components/ayu/AyuAvatar";
import { mapVoiceToAyuState } from "@/components/ayu/AyuState";
import { UrgentHelp } from "@/components/ayu/UrgentHelp";
import { Sheet } from "@/components/ui/Sheet";
import {
  type AgentCard, type AgentEvent, answerConfirm, type ConfirmCard, createAgentMemory, grantAgentConsent, runAgentTurn,
} from "@/lib/agent";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { checkQuestion, commandText, MAX_QUESTION_CHARS, voiceQuestion } from "@/lib/ayu/ask";
import { consultationTools, onVisitNotice } from "@/lib/consultation/agentTools";
import { type UrgentSubject, urgentSubject } from "@/lib/emergency/subject";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { isUrgent } from "@/lib/plan/urgent";
import { isSosCommand } from "@/lib/sos/phrases";
import { useCapability } from "@/lib/status/useCapability";
import { cloudAvailable, cloudGrant, cloudSpeechHeaders } from "@/lib/voice/cloudSpeech";
import { useAyuLevel } from "@/lib/voice/level";
import { prerenderedFor } from "@/lib/voice/phrases";
import { type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import { attachLifecycle, browserDeps, COMMAND, ConsultationRecorder, type Failure } from "@/lib/voice/recorder";
import { useVoiceSettings } from "@/lib/voice/settings";
import { useProfiles, useSession } from "../ProfileProvider";
import { AgentCardView } from "./AgentCardView";
import { DeviceOnlyNotice } from "./DeviceOnlyNotice";
import styles from "./VoiceMode.module.css";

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

// With speech off or broken, the caption stays this long before Ayu opens another screen.
const READ_MS = 4000;

const noopSubscribe = () => () => {};

// Full-screen voice surface. The parent keys it by session and language, so a profile switch unmounts it,
// which stops capture, speech and the running turn.
export function VoiceMode({ onExit }: { onExit: (path?: string) => void }) {
  const profiles = useProfiles();
  const { active, session: manager, voiceLocale, setLocale } = profiles;
  const [memory] = useState(createAgentMemory);
  const session = useSession();
  const t = useT();
  const cap = useCapability();
  const { settings } = useVoiceSettings();
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const [heard, setHeard] = useState("");
  const [said, setSaid] = useState("");
  const [cards, setCards] = useState<AgentCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const [confirm, setConfirm] = useState<ConfirmCard | null>(null);
  const [notice, setNotice] = useState("");
  const [needsServer, setNeedsServer] = useState(false);
  // The question to ask again once the person allows the outside service.
  const [consent, setConsent] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [playing, setPlaying] = useState<PlayerState>("idle");
  const [audioEl, setAudioEl] = useState<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  // A screen the turn asked for, opened only after Ayu has finished speaking.
  const after = useRef<{ path: string; spoke: boolean; timer: number | null } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const avatar = useRef<SVGSVGElement>(null);

  const [rec] = useState(() => {
    const base = browserDeps();
    const deps = base && { ...base, vadOptions: () => ({ endSilenceMs: settingsRef.current.endSilenceMs }) };
    return deps ? new ConsultationRecorder(session, (s) => manager.isCurrent(s), voiceLocale, deps, COMMAND, () => cloudGrant(session.profileId, "short_stt")) : null;
  });
  const [player] = useState(
    () =>
      new SpeechPlayer({
        fetch: (...a) => fetch(...a),
        createAudio: () => new Audio(),
        createUrl: (b) => URL.createObjectURL(b),
        revokeUrl: (u) => URL.revokeObjectURL(u),
        onState: (state) => setPlaying(state),
        lookup: prerenderedFor,
        onAudioElement: (el) => setAudioEl(typeof HTMLAudioElement !== "undefined" && el instanceof HTMLAudioElement ? el : null),
        speechHeaders: () => cloudSpeechHeaders(session.profileId),
        preferDeviceVoice: true,
      }),
  );
  const snap = useSyncExternalStore(rec?.subscribe ?? noopSubscribe, () => rec?.snapshot() ?? null, () => null);

  useEffect(() => (rec ? attachLifecycle(rec, window, document) : undefined), [rec]);
  useEffect(() => {
    const ac = new AbortController();
    void cloudAvailable(fetch, ac.signal);
    return () => ac.abort();
  }, []);
  // The app behind the overlay leaves the tab order and the accessibility tree.
  useEffect(() => {
    const app = document.querySelector<HTMLElement>(".app");
    if (app) app.inert = true;
    root.current?.focus();
    return () => {
      if (app) app.inert = false;
    };
  }, []);
  const dropNavigation = useCallback(() => {
    if (after.current?.timer != null) window.clearTimeout(after.current.timer);
    after.current = null;
  }, []);
  useReturnFocus(true);
  useEffect(
    () => () => {
      turn.current++;
      dropNavigation();
      answerConfirm(memory, false);
      memory.unsubscribe?.();
      memory.unsubscribe = null;
      player.stop();
      rec?.cancel();
    },
    [player, rec, memory, dropNavigation],
  );

  const openPending = () => {
    const pending = after.current;
    if (!pending) return;
    dropNavigation();
    onExit(pending.path);
  };
  // Speech finished: go now. Speech failed or was blocked: give the caption time to be read.
  useEffect(() => {
    const pending = after.current;
    if (!pending) return;
    if (playing === "playing") pending.spoke = true;
    else if (playing === "idle" && pending.spoke) openPending();
    else if (playing === "error" || playing === "blocked") pending.timer ??= window.setTimeout(openPending, READ_MS);
  });

  // Recording time warnings arrive between turns, from the consultation tools.
  useEffect(
    () => onVisitNotice((say) => {
      setSaid(say);
      if (cap.tts) void player.speak(say, voiceLocale, session.signal);
    }),
    [cap.tts, player, voiceLocale, session],
  );

  // The labelled fallback when a visit cannot be recorded or transcribed.
  const openSample = async () => {
    const drafts = profiles.consultations;
    if (!active || !drafts || !manager.isCurrent(session)) return;
    player.stop();
    setBusy(true);
    try {
      const out = await consultationTools.sample({
        profileId: active.id, locale: active.locale, timezone: active.timezone, signal: session.signal, drafts,
        commit: (write) => manager.commit(session, write),
      });
      if (!manager.isCurrent(session)) return;
      const card = out.card;
      setCards((c) => [...c.filter((x) => x.kind !== "sample_offer" && x.kind !== "transcript"), ...(card ? [card] : [])]);
      if (out.say) {
        setSaid(out.say);
        if (cap.tts) void player.speak(out.say, voiceLocale, session.signal);
      }
    } catch {
      if (manager.isCurrent(session)) setNotice(t("consultation.sample.failed"));
    } finally {
      setBusy(false);
    }
  };

  const phase = snap?.phase ?? "idle";
  const listening = phase === "listening";
  const capturing = phase === "requesting" || listening || phase === "stopping" || phase === "transcribing";
  const source = listening ? (rec?.liveStream() ?? null) : playing === "playing" ? audioEl : null;
  useAyuLevel(avatar, source, Boolean(source));

  const listen = () => {
    dropNavigation();
    player.stop();
    setNotice("");
    rec?.reset();
    rec?.begin();
    void rec?.start();
  };

  const run = async (utterance: string) => {
    if (!active || !manager.isCurrent(session)) return;
    const checked = checkQuestion(utterance);
    if (!checked.ok) return;
    const question = checked.text;
    const deps = { session: manager, memory, profile: active, repos: profiles, setLocale };
    const urgentNow = isSosCommand(question) || isUrgent(question);
    let events: AsyncIterator<AgentEvent> | null = null;
    let first: IteratorResult<AgentEvent> | null = null;
    if (memory.pending && !urgentNow) {
      // The loop takes a spoken yes or no for the card on screen and ends there; anything else is a new turn.
      events = runAgentTurn(question, deps)[Symbol.asyncIterator]();
      setConfirm(null);
      first = await events.next();
      if (first.done) return;
    }
    const mine = ++turn.current;
    const live = () => turn.current === mine && manager.isCurrent(session);
    dropNavigation();
    player.stop();
    rec?.cancel();
    setHeard(question);
    setSaid("");
    // An open verification stays on screen, so its answers reach the same card.
    setCards((c) => c.filter((card) => card.kind === "proposal"));
    setNotice("");
    setNeedsServer(false);
    setConsent(null);
    // The 112 message comes before any agent work, so it never depends on the loop or the network.
    if (urgentNow) {
      answerConfirm(memory, false);
      setConfirm(null);
      setCards([]);
      setUrgent(urgentSubject(question));
      return;
    }
    setBusy(true);
    const spoken: string[] = [];
    let path = "";
    // A newly opened verification reads its own first question, so Ayu does not say it over that.
    const verifying = cards.some((card) => card.kind === "proposal");
    let opened = false;
    try {
      events ??= runAgentTurn(question, deps)[Symbol.asyncIterator]();
      for (let next = first ?? (await events.next()); !next.done; next = await events.next()) {
        const event = next.value;
        if (!live()) return;
        if (event.type === "urgent") {
          player.stop();
          setCards([]);
          setUrgent(urgentSubject(question));
          return;
        }
        if (event.type === "card") {
          const card = event.card;
          if (card.kind === "navigate") {
            if (typeof card.path === "string" && /^\/(?!\/)/.test(card.path)) path = card.path;
          } else {
            opened ||= card.kind === "proposal" && !verifying;
            setCards((c) => [...c.filter((x) => x.kind !== "proposal"), card]);
          }
        } else if (event.type === "confirm") {
          setConfirm(event.card);
          setSaid(event.card.readback);
          if (cap.tts) void player.speak(event.card.readback, voiceLocale, session.signal);
        } else if (event.type === "tool") {
          setNotice(event.summary);
        } else if (event.type === "say") {
          spoken.push(event.text);
          setSaid(spoken.join(" "));
          setNotice("");
        } else if (event.type === "unavailable") {
          if (event.reason === "consent") setConsent(question);
          else if (event.reason === "device_only") {
            setNotice("");
            setNeedsServer(true);
          } else setNotice(t("voiceMode.unavailable"));
        }
      }
      if (!live()) return;
      const speech = cap.tts && !opened && spoken.length ? spoken.join(" ") : "";
      if (path) after.current = { path, spoke: false, timer: speech ? null : window.setTimeout(openPending, READ_MS) };
      if (speech) void player.speak(speech, voiceLocale, session.signal);
    } catch {
      if (live()) setNotice(t("voiceMode.unavailable"));
    } finally {
      if (turn.current === mine) setBusy(false);
    }
  };

  // A finished transcript is asked once, then the recorder goes back to idle.
  useEffect(() => {
    if (!rec) return;
    return rec.subscribe((s) => {
      if (s.phase !== "done" || !s.result) return;
      const words = voiceQuestion(commandText(s.result), false);
      rec.reset();
      if (words !== null) void run(words);
    });
  });

  if (!active) return null;

  const speaking = playing === "loading" || playing === "playing";
  const mood = mapVoiceToAyuState({
    phase: busy ? "thinking" : phase,
    playerState: playing,
    urgent: false,
    offline: cap.state !== "checking" && !cap.stt && !cap.tts,
    confirmed: false,
    stepError: false,
  });
  const status = listening
    ? t("voice.listening.label")
    : busy || phase === "stopping" || phase === "transcribing"
      ? t("ayu.panel.thinking.label")
      : speaking
        ? t("ayu.panel.speaking.label")
        : phase === "error" && snap?.failure
          ? t(MIC_FAILURE[snap.failure])
          : t("ayu.panel.ready.label");
  const micReady = !!rec && cap.stt;

  return (
    <div ref={root} tabIndex={-1} className={styles.overlay} role="dialog" aria-modal="true" aria-label={t("voiceMode.title")}>
      {urgent ? (
        <div className={styles.urgent}>
          <UrgentHelp subject={urgent} onBack={() => setUrgent(null)} />
        </div>
      ) : (
        <>
          <header className={styles.head}>
            <button type="button" className="button button-glass button-small" onClick={() => onExit()}>
              <ArrowLeft size={16} aria-hidden="true" /> {t("voiceMode.exit")}
            </button>
            <span className="ayu-profile-pill">{active.displayName}</span>
          </header>

          <div className={styles.body}>
            <AyuAvatar state={mood} size={160} avatarRef={avatar} liveLevel={Boolean(source)} />
            <p className={styles.status} role="status">{status}</p>
            <div className={styles.captions} aria-live="polite">
              {heard && <p className="row-meta">{t("ayu.panel.you")}: {heard}</p>}
              {said ? <p className={styles.caption}>{said}</p> : !heard && <p className="hint">{t("voiceMode.hint")}</p>}
              {notice && <p className="notice">{notice}</p>}
              {needsServer && <DeviceOnlyNotice onSettings={() => onExit("/settings/processing")} />}
            </div>
            {confirm && (
              <>
                <AgentCardView card={confirm} />
                <div className={styles.answers}>
                  {([true, false] as const).map((ok) => (
                    <button
                      key={String(ok)}
                      type="button"
                      className={`button ${ok ? "button-primary" : "button-glass"} ${styles.answer}`}
                      onClick={() => {
                        setConfirm(null);
                        player.stop();
                        answerConfirm(memory, ok);
                      }}
                    >
                      {t(ok ? "voiceMode.yes" : "voiceMode.no")}
                    </button>
                  ))}
                </div>
              </>
            )}
            {cards.map((card, i) =>
              card.kind === "sample_offer" ? (
                <button key={i} type="button" className="button button-glass" disabled={busy} onClick={() => void openSample()}>
                  {t("consultation.sample.use")}
                </button>
              ) : (
                <Fragment key={card.kind === "proposal" ? "proposal" : i}>
                  {card.sample === true && <p className="state state-pending">{t("consultation.source.fixture")}</p>}
                  <AgentCardView card={card} />
                </Fragment>
              ))}
          </div>

          <div className={styles.dock}>
            <button
              type="button"
              className={styles.mic}
              data-live={listening || undefined}
              disabled={!micReady}
              aria-label={capturing ? t("voiceMode.tapToStop") : t("voiceMode.tapToTalk")}
              onClick={() => (listening ? rec?.stop() : capturing ? rec?.cancel() : listen())}
            >
              {capturing ? <Square size={28} aria-hidden="true" /> : <Mic size={32} aria-hidden="true" />}
            </button>
            <p className="row-meta">{capturing ? t("voiceMode.tapToStop") : t("voiceMode.tapToTalk")}</p>
            <form
              className={styles.form}
              onSubmit={(e) => {
                e.preventDefault();
                setText("");
                void run(text);
              }}
            >
              <input
                className="input"
                type="text"
                autoComplete="off"
                maxLength={MAX_QUESTION_CHARS}
                value={text}
                onChange={(e) => setText(e.target.value)}
                aria-label={t("voiceMode.type")}
                placeholder={t("voiceMode.type")}
              />
              <button type="submit" className="button button-primary" aria-label={t("voiceMode.send")}>
                <SendHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </form>
            <p className={styles.place}>
              {t(cloudGrant(session.profileId, "short_stt") ? "voiceMode.placeExternal" : "voiceMode.placeServer")}
            </p>
          </div>
        </>
      )}
      {consent !== null && !urgent && (
        <Sheet title={t("voiceMode.consentTitle")} onClose={() => setConsent(null)}>
          <p>{t("voiceMode.consent")}</p>
          <p>{t("cloudSpeech.duration", { name: active.displayName })}</p>
          <div className={styles.answers}>
            <button type="button" className="button button-glass" onClick={() => setConsent(null)}>{t("cloudSpeech.later")}</button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                if (!manager.isCurrent(session)) return;
                grantAgentConsent(active.id);
                setConsent(null);
                void run(consent);
              }}
            >
              {t("cloudSpeech.allow")}
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
