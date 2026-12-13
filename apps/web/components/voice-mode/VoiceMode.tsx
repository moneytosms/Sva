"use client";

import "./extra";
import { Keyboard, Mic, Pause, Play, SendHorizontal, Square } from "lucide-react";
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
import { type BargeInHandle, createBargeIn, getGrantedMicStream } from "@/lib/voice/bargein";
import { useAyuLevel } from "@/lib/voice/level";
import { prerenderedFor } from "@/lib/voice/phrases";
import { type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import { attachLifecycle, browserDeps, COMMAND, ConsultationRecorder, type Failure } from "@/lib/voice/recorder";
import { useVoiceSettings } from "@/lib/voice/settings";
import { useProfiles, useSession } from "../ProfileProvider";
import { AgentCardView } from "./AgentCardView";
import { DeviceOnlyNotice } from "./DeviceOnlyNotice";
import { ModeSwitch } from "./ModeSwitch";
import { SarvamConsent } from "./SarvamConsent";
import { allowSarvam, declineSarvam, shouldAskSarvam } from "./sarvamOffer";
import { unavailableNotice } from "./unavailableNotice";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";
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

// Lets a turn settle (speech starting, mic released) before Ayu listens again.
const RELISTEN_MS = 300;
const SILENT_TURNS = 2;

// Chips say fixed commands the on-device rules understand; the transcript shows the label.
const CHIPS = [
  { label: "voiceMode.chip.visit", say: "start listening" },
  { label: "voiceMode.chip.today", say: "did i take my medicine" },
  { label: "voiceMode.chip.reminder", say: "remind me in a minute" },
  { label: "voiceMode.chip.hospital", say: "find a hospital near me" },
] as const;

type Turn = { id: number; you: string; ayu: string; cards: AgentCard[]; notice: string };

const isProposal = (card: AgentCard) => card.kind === "proposal";

const noopSubscribe = () => () => {};

// Full-screen voice surface. The parent keys it by session and language, so a profile switch unmounts it,
// which stops capture, speech and the running turn.
export function VoiceMode({ onExit, closing = false }: { onExit: (path?: string) => void; closing?: boolean }) {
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

  const [turns, setTurns] = useState<Turn[]>([]);
  // Hands-free is on until the person pauses it, types, hides the app or stays silent.
  const [paused, setPaused] = useState(false);
  const [deviceOnly, setDeviceOnly] = useState(false);
  useEffect(() => {
    let live = true;
    void Promise.resolve(pendingProcessingMode()).then(() => {
      if (live) setDeviceOnly(currentMode() === "device_only");
    });
    return () => {
      live = false;
    };
  }, []);
  const [typing, setTyping] = useState(false);
  const [verifySpeaking, setVerifySpeaking] = useState(false);
  const silent = useRef(0);
  const barge = useRef<BargeInHandle | null>(null);
  const strikes = useRef({ early: 0 });
  const [bargeOff, setBargeOff] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [urgent, setUrgent] = useState<UrgentSubject | null>(null);
  const [confirm, setConfirm] = useState<ConfirmCard | null>(null);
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
  const ring = useRef<SVGSVGElement>(null);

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
  // Nothing listens or speaks until the server has answered and any offer is settled.
  const [offer, setOffer] = useState<"checking" | "ask" | "done">("checking");
  useEffect(() => {
    let live = true;
    const ac = new AbortController();
    const settle = () => {
      if (live) setOffer(session.profileId && shouldAskSarvam(session.profileId) ? "ask" : "done");
    };
    // A slow or silent server must not hold the screen.
    const giveUp = window.setTimeout(settle, 3000);
    void cloudAvailable(fetch, ac.signal).then(settle);
    return () => {
      live = false;
      window.clearTimeout(giveUp);
      ac.abort();
    };
  }, [session]);
  // The app behind the overlay leaves the tab order and the accessibility tree.
  useEffect(() => {
    const app = document.querySelector<HTMLElement>(".app");
    if (app) app.inert = true;
    root.current?.focus();
    return () => {
      if (app) app.inert = false;
    };
  }, []);
  // Changes the newest turn, opening one if Ayu speaks first.
  const amend = useCallback((change: (turn: Turn) => Partial<Turn>) => {
    setTurns((all) => {
      const last = all.at(-1) ?? { id: 0, you: "", ayu: "", cards: [], notice: "" };
      return [...all.slice(0, -1), { ...last, ...change(last) }];
    });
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
      amend(() => ({ ayu: say }));
      if (cap.tts) void player.speak(say, voiceLocale, session.signal);
    }),
    [cap.tts, player, voiceLocale, session, amend],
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
      amend((current) => ({
        cards: [...current.cards.filter((x) => x.kind !== "sample_offer" && x.kind !== "transcript"), ...(card ? [card] : [])],
      }));
      if (out.say) {
        const say = out.say;
        amend(() => ({ ayu: say }));
        if (cap.tts) void player.speak(out.say, voiceLocale, session.signal);
      }
    } catch {
      if (manager.isCurrent(session)) amend(() => ({ notice: t("consultation.sample.failed") }));
    } finally {
      setBusy(false);
    }
  };

  const phase = snap?.phase ?? "idle";
  const listening = phase === "listening";
  const capturing = phase === "requesting" || listening || phase === "stopping" || phase === "transcribing";
  const source = listening ? (rec?.liveStream() ?? null) : playing === "playing" ? audioEl : null;
  useAyuLevel(avatar, source, Boolean(source));
  useAyuLevel(ring, source, Boolean(source));

  const listen = () => {
    barge.current?.disarm();
    dropNavigation();
    player.stop();
    rec?.reset();
    rec?.begin();
    void rec?.start();
  };

  const run = async (utterance: string, shown?: string) => {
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
    silent.current = 0;
    barge.current?.disarm();
    dropNavigation();
    player.stop();
    rec?.cancel();
    setTurns((all) => [...all, { id: mine, you: shown ?? question, ayu: "", cards: [], notice: "" }]);
    setConsent(null);
    const here = (change: (entry: Turn) => Partial<Turn>) =>
      setTurns((all) => all.map((entry) => (entry.id === mine ? { ...entry, ...change(entry) } : entry)));
    // The 112 message comes before any agent work, so it never depends on the loop or the network.
    if (urgentNow) {
      answerConfirm(memory, false);
      setConfirm(null);
      setPaused(true);
      setUrgent(urgentSubject(question));
      return;
    }
    setBusy(true);
    const spoken: string[] = [];
    let path = "";
    // A newly opened verification reads its own first question, so Ayu does not say it over that.
    const verifying = turns.some((entry) => entry.cards.some(isProposal));
    let opened = false;
    try {
      events ??= runAgentTurn(question, deps)[Symbol.asyncIterator]();
      for (let next = first ?? (await events.next()); !next.done; next = await events.next()) {
        const event = next.value;
        if (!live()) return;
        if (event.type === "urgent") {
          player.stop();
          setPaused(true);
          setUrgent(urgentSubject(question));
          return;
        }
        if (event.type === "card") {
          const card = event.card;
          // A transcript or sample offer is only current until the next card.
          setTurns((all) => all.map((entry) => ({ ...entry, cards: entry.cards.filter((x) => x.kind !== "sample_offer" && x.kind !== "transcript") })));
          if (card.kind === "navigate") {
            if (typeof card.path === "string" && /^\/(?!\/)/.test(card.path)) path = card.path;
          } else if (card.kind === "proposal") {
            opened ||= !verifying;
            // One verification stays where it opened, so its progress survives later turns.
            setTurns((all) => {
              const open = all.flatMap((entry) => entry.cards).find(isProposal);
              if (open && (!card.consultationId || open.consultationId === card.consultationId)) return all;
              return all.map((entry) => {
                const rest = entry.cards.filter((x) => !isProposal(x));
                return { ...entry, cards: entry.id === mine ? [...rest, card] : rest };
              });
            });
          } else {
            here((entry) => ({ cards: [...entry.cards, card] }));
          }
        } else if (event.type === "confirm") {
          setConfirm(event.card);
          here(() => ({ ayu: event.card.readback, notice: "" }));
          if (cap.tts) void player.speak(event.card.readback, voiceLocale, session.signal);
        } else if (event.type === "tool") {
          here(() => ({ notice: event.summary }));
        } else if (event.type === "say") {
          spoken.push(event.text);
          const all = spoken.join(" ");
          here(() => ({ ayu: all, notice: "" }));
        } else if (event.type === "unavailable") {
          if (event.reason === "consent") setConsent(question);
          else if (event.reason === "device_only") {
            setDeviceOnly(true);
            here(() => ({ notice: "" }));
          }
          else here(() => ({ notice: t(unavailableNotice(event.reason)) }));
        }
      }
      if (!live()) return;
      const speech = cap.tts && !opened && spoken.length ? spoken.join(" ") : "";
      if (path) after.current = { path, spoke: false, timer: speech ? null : window.setTimeout(openPending, READ_MS) };
      if (speech) void player.speak(speech, voiceLocale, session.signal);
    } catch {
      if (live()) here(() => ({ notice: t("voiceMode.unavailable") }));
    } finally {
      if (turn.current === mine) setBusy(false);
    }
  };

  // Silence or a mic problem: after two quiet turns, or any fault, Ayu waits for a tap.
  useEffect(() => {
    if (!rec) return;
    let last = rec.snapshot().phase;
    return rec.subscribe((s) => {
      const entered = s.phase !== last;
      last = s.phase;
      if (!entered || s.phase !== "error") return;
      if (s.failure === "no_speech" || s.failure === "too_long") {
        silent.current += 1;
        if (silent.current >= SILENT_TURNS) setPaused(true);
      } else setPaused(true);
    });
  }, [rec]);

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

  const speaking = playing === "loading" || playing === "playing";
  const micReady = !!rec && cap.stt;
  const recording = consultationTools.isRecording();
  // While a visit is recorded the mic belongs to it: its words must not become commands.
  const handsFree = micReady && offer === "done" && !closing && !paused && !typing && !urgent && consent === null && !recording;
  const quiet = (phase === "idle" || phase === "error") && !speaking && !verifySpeaking && (!busy || confirm !== null);

  useEffect(() => {
    if (!handsFree || !quiet) return;
    const id = window.setTimeout(() => {
      if (document.visibilityState === "visible") listen();
    }, RELISTEN_MS);
    return () => window.clearTimeout(id);
  });
  // Talking over Ayu stops her and starts a fresh turn (#122). The interrupting audio is never kept.
  useEffect(() => {
    if (!handsFree || bargeOff || playing !== "playing") return;
    let live = true;
    const handle = createBargeIn({
      getStream: getGrantedMicStream,
      now: () => performance.now(),
      strikes: strikes.current,
      onBargeIn: () => {
        if (live && manager.isCurrent(session)) listen();
      },
      onSelfTrigger: () => {
        if (live) setBargeOff(true);
      },
    });
    barge.current = handle;
    void handle.arm();
    return () => {
      live = false;
      handle.disarm();
    };
    // listen is stable enough; re-arming on every render would reopen the mic.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, handsFree, bargeOff, session]);
  // Nothing listens while the app is hidden; coming back needs a tap.
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "visible") return;
      setPaused(true);
      barge.current?.disarm();
      rec?.cancel();
      player.stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, [rec, player]);
  useEffect(() => {
    const heard = (event: Event) => setVerifySpeaking((event as CustomEvent<boolean>).detail);
    window.addEventListener("sva:verify-speaking", heard);
    return () => window.removeEventListener("sva:verify-speaking", heard);
  }, []);
  useEffect(() => {
    if (!closing) return;
    barge.current?.disarm();
    rec?.cancel();
    player.stop();
  }, [closing, rec, player]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [turns, confirm]);

  const resume = () => {
    silent.current = 0;
    setPaused(false);
    setTyping(false);
    listen();
  };
  const pause = () => {
    setPaused(true);
    barge.current?.disarm();
    rec?.cancel();
    player.stop();
  };
  // Tapping the orb ends the turn while listening; otherwise it interrupts and listens.
  const tapOrb = () => {
    if (listening) rec?.stop();
    else if (capturing) pause();
    else if (micReady) resume();
  };

  if (!active) return null;

  const mood = mapVoiceToAyuState({
    phase: busy ? "thinking" : phase,
    playerState: playing,
    urgent: false,
    // A sleeping mascot reads as broken on a screen made for talking.
    offline: false,
    confirmed: false,
    stepError: false,
  });
  const status = listening
    ? t("voice.listening.label")
    : recording
      ? t("voiceMode.recording")
      : busy || phase === "stopping" || phase === "transcribing"
        ? t("ayu.panel.thinking.label")
        : speaking || verifySpeaking
          ? t("ayu.panel.speaking.label")
          : phase === "error" && snap?.failure && snap.failure !== "no_speech"
            ? t(MIC_FAILURE[snap.failure])
            : !micReady
              ? ""
              : handsFree
                ? t("voice.listening.label")
                : t("voiceMode.tapToTalk");
  // Typing sits behind the keyboard button only while Ayu can listen. With voice off (device only,
  // no speech service, or a browser that cannot record) the text box is the one way to ask, so it
  // shows at once.
  const showInput = typing || (cap.state !== "checking" && !micReady);
  const phaseName = listening ? "listening" : busy ? "thinking" : speaking ? "speaking" : "idle";

  return (
    <div ref={root} tabIndex={-1} className={styles.overlay} role="dialog" aria-modal="true" aria-label={t("voiceMode.title")} data-voice={closing ? "closing" : "open"}>
      {urgent ? (
        <div className={styles.urgent}>
          <UrgentHelp subject={urgent} onBack={() => setUrgent(null)} />
        </div>
      ) : (
        <>
          <header className={styles.head}>
            <ModeSwitch mode={closing ? "app" : "voice"} appLabel={t("voiceMode.exit")} onSelect={() => onExit()} />
            <span className="ayu-profile-pill">{active.displayName}</span>
          </header>

          {offer === "ask" ? (
            <SarvamConsent
              onUse={() => {
                if (session.profileId && !session.signal.aborted) allowSarvam(session.profileId);
                setOffer("done");
              }}
              onLater={() => {
                if (session.profileId) declineSarvam(session.profileId);
                setOffer("done");
              }}
            />
          ) : (
          <>

            <div className={styles.stage} data-compact={turns.length > 0 || undefined}>
              <button
                type="button"
                className={styles.orb}
                data-phase={phaseName}
                disabled={!micReady}
                aria-label={listening ? t("voiceMode.tapToStop") : t("voiceMode.tapToTalk")}
                onClick={tapOrb}
              >
                <svg ref={ring} className={styles.ring} viewBox="0 0 100 100" aria-hidden="true">
                  <defs>
                    <radialGradient id="voice-aura">
                      <stop offset="55%" className={styles.glow} />
                      <stop offset="100%" className={styles.glow} stopOpacity="0" />
                    </radialGradient>
                    <radialGradient id="voice-halo">
                      <stop offset="70%" className={styles.glow} />
                      <stop offset="100%" className={styles.tint} stopOpacity="0.4" />
                    </radialGradient>
                  </defs>
                  <circle className={styles.aura} cx="50" cy="50" r="62" />
                  <circle className={styles.halo} cx="50" cy="50" r="45" />
                  <circle className={styles.edge} cx="50" cy="50" r="41" />
                </svg>
                <AyuAvatar state={mood} size={turns.length ? 84 : 168} avatarRef={avatar} liveLevel={Boolean(source)} />
              </button>
              <p className={styles.status} role="status">{status}</p>
            </div>

            <div className={styles.body} data-empty={turns.length === 0 || undefined}>
              {turns.length === 0 && !deviceOnly && <p className={styles.lead}>{t("voiceMode.hint")}</p>}
              <div className={styles.thread} role="log" aria-live="polite">
                {turns.map((entry) => (
                  <div key={entry.id} className={styles.turn}>
                    {entry.you && (
                      <p className={styles.you}>
                        <span className="visually-hidden">{t("ayu.panel.you")}: </span>{entry.you}
                      </p>
                    )}
                    <div className={styles.reply}>
                      {entry.ayu && <p className={styles.caption}>{entry.ayu}</p>}
                      {entry.notice && <p className="notice">{entry.notice}</p>}
                      {entry.cards.map((card, i) =>
                        card.kind === "sample_offer" ? (
                          <button key={i} type="button" className="button button-glass" disabled={busy} onClick={() => void openSample()}>
                            {t("consultation.sample.use")}
                          </button>
                        ) : (
                          <Fragment key={isProposal(card) ? "proposal" : i}>
                            {card.sample === true && <p className="state state-pending">{t("consultation.source.fixture")}</p>}
                            <AgentCardView card={card} />
                          </Fragment>
                        ))}
                    </div>
                  </div>
                ))}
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
                          rec?.cancel();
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
              <div ref={end} />
            </div>

            <div className={styles.dock}>
              {deviceOnly && <DeviceOnlyNotice onSettings={() => onExit("/settings/processing")} />}
              <div className={styles.chips} data-row={turns.length > 0 || undefined}>
                {recording && (
                  <button type="button" className={`button button-primary ${styles.chip}`} onClick={() => void run("we're done", t("voiceMode.chip.done"))}>
                    {t("voiceMode.chip.done")}
                  </button>
                )}
                {!recording && CHIPS.map((chip) => (
                  <button key={chip.say} type="button" className={`button button-glass ${styles.chip}`} disabled={busy} onClick={() => void run(chip.say, t(chip.label))}>
                    {t(chip.label)}
                  </button>
                ))}
              </div>
              <div className={styles.controls}>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t("voiceMode.keyboard")}
                  aria-pressed={showInput}
                  onClick={() => {
                    if (!typing) pause();
                    setTyping(!typing);
                  }}
                >
                  <Keyboard size={22} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={styles.mic}
                  data-live={listening || undefined}
                  aria-label={capturing ? t("voiceMode.tapToStop") : t("voiceMode.tapToTalk")}
                  onClick={() => (micReady ? tapOrb() : setTyping(true))}
                >
                  {capturing ? <Square size={24} aria-hidden="true" /> : <Mic size={28} aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={!micReady}
                  aria-label={paused ? t("voiceMode.resume") : t("voiceMode.pause")}
                  onClick={paused ? resume : pause}
                >
                  {paused ? <Play size={22} aria-hidden="true" /> : <Pause size={22} aria-hidden="true" />}
                </button>
              </div>
              {showInput && (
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
              )}
              <p className={styles.place} hidden={deviceOnly}>
                {t(cloudGrant(session.profileId, "short_stt") ? "voiceMode.placeExternal" : "voiceMode.placeServer")}
              </p>
            </div>
          </>
          )}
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
