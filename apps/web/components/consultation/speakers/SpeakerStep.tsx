"use client";

import type { TranscriptSegment } from "@sva/contracts";
import { ArrowRight, EyeOff, Play, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import type { ConsultationDraft, DraftStore, StoredRevision } from "@/lib/consultation/model";
import { applyRedactions, HIDDEN, isWord, type Redaction, units } from "@/lib/consultation/redact";
import { editSegment, sameSegments } from "@/lib/consultation/segments";
import { useT } from "@/lib/i18n/context";
import { LANG } from "../labels";
import styles from "./SpeakerStep.module.css";
import { useSnippet } from "./useSnippet";

// Caregiver is stored on the family side ("patient"); the transcript only separates the doctor from the rest.
const ROLES = [
  { id: "doctor", speaker: "doctor", label: "speakers.role.doctor" },
  { id: "me", speaker: "patient", label: "speakers.role.me" },
  { id: "caregiver", speaker: "patient", label: "speakers.role.caregiver" },
  { id: "other", speaker: "unknown", label: "speakers.role.other" },
] as const;
type Role = (typeof ROLES)[number]["id"];
const LONG_PRESS_MS = 600;
const SAMPLE_CHARS = 90;

type Props = {
  store: DraftStore;
  draft: ConsultationDraft;
  revision: StoredRevision;
  voices: Record<string, number> | null;
  offTopicSegmentIds?: string[];
  onDone: (changed: boolean) => void;
  onClose: () => void;
};

// One card per detected voice; without voice information, one per line.
function groupsOf(segments: TranscriptSegment[], voices: Record<string, number> | null) {
  const groups = new Map<string, TranscriptSegment[]>();
  for (const s of segments) {
    const key = voices?.[s.id] === undefined ? s.id : `voice-${voices[s.id]}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups];
}

const sample = (text: string) => {
  const chars = Array.from(text);
  return chars.length > SAMPLE_CHARS ? `${chars.slice(0, SAMPLE_CHARS).join("")}…` : text;
};

export function SpeakerStep({ store, draft, revision, voices, offTopicSegmentIds = [], onDone, onClose }: Props) {
  const t = useT();
  const session = useSession();
  const { session: manager } = useProfiles();
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [redactions, setRedactions] = useState<Record<string, Redaction>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean }>({ fired: false });
  const play = useSnippet(draft);
  const groups = groupsOf(revision.segments, voices);
  const lang = LANG[draft.locale];

  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView?.({ block: "start" });
    const p = press.current;
    return () => clearTimeout(p.timer);
  }, []);

  const redact = (id: string, change: Omit<Redaction, "id">) =>
    setRedactions((all) => ({ ...all, [id]: { ...all[id], ...change, id } }));
  const toggleWord = (id: string, index: number) => {
    const words = new Set(redactions[id]?.words);
    if (!words.delete(index)) words.add(index);
    redact(id, { words });
  };
  const startPress = (id: string) => {
    clearTimeout(press.current.timer);
    press.current.fired = false;
    press.current.timer = setTimeout(() => {
      press.current.fired = true;
      redact(id, { line: true });
    }, LONG_PRESS_MS);
  };
  const endPress = () => clearTimeout(press.current.timer);

  const speakerFor = (key: string, s: TranscriptSegment) => {
    const role = ROLES.find((r) => r.id === roles[key]);
    return role ? editSegment(s, s.text, role.speaker) : s;
  };
  const labeled = groups.flatMap(([key, lines]) => lines.map((s) => speakerFor(key, s)));
  const order = new Map(revision.segments.map((s, i) => [s.id, i]));
  labeled.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  const next = applyRedactions(labeled, Object.values(redactions));

  const save = async () => {
    if (sameSegments(next.segments, revision.segments)) return onDone(false);
    setBusy(true);
    setFailed(false);
    try {
      await manager.commit(session, (profileId) =>
        store.addRevision(profileId, draft.id, revision.revision, next.segments, next.scrub));
      if (!session.signal.aborted) onDone(true);
    } catch {
      if (!session.signal.aborted) {
        setFailed(true);
        setBusy(false);
      }
    }
  };

  return (
    <section className={styles.step} aria-labelledby="speakers-heading">
      <header>
        <h2 id="speakers-heading" ref={heading} tabIndex={-1}>{t("speakers.title")}</h2>
        <p className="row-meta">{t("speakers.intro")}</p>
      </header>

      <ol className={styles.list}>
        {groups.map(([key, lines], i) => {
          const first = lines.reduce((a, b) => (b.text.length > a.text.length ? b : a));
          const shown = next.segments.find((s) => s.id === first.id)?.text;
          const title = t(voices ? "speakers.voice" : "speakers.line", { n: i + 1 });
          return (
            <li key={key} className={`card glass ${styles.voice}`}>
              <fieldset>
                <legend className="row-title">{title}</legend>
                {shown && <blockquote className="evidence" lang={lang}>{sample(shown)}</blockquote>}
                {play && first.startMs !== null && first.endMs !== null && (
                  <button type="button" className="button button-ghost" onClick={() => void play(first.startMs!, first.endMs!)}>
                    <Play size={18} strokeWidth={1.75} aria-hidden="true" /> {t("speakers.play")}
                  </button>
                )}
                <div className={styles.roles}>
                  {ROLES.map((role) => (
                    <label key={role.id} className={styles.role}>
                      <input type="radio" name={`who-${key}`} checked={roles[key] === role.id}
                        onChange={() => setRoles((all) => ({ ...all, [key]: role.id }))} />
                      {t(role.label)}
                    </label>
                  ))}
                </div>
              </fieldset>
            </li>
          );
        })}
      </ol>

      <header>
        <h3 className="section-heading">{t("speakers.privacy.title")}</h3>
        <p className="row-meta">{t("speakers.privacy.intro")}</p>
      </header>

      <ol className={styles.list}>
        {revision.segments.map((s, i) => {
          const r = redactions[s.id];
          const offTopic = offTopicSegmentIds.includes(s.id);
          const changed = !!(r?.line || r?.words?.size || r?.removed);
          return (
            <li key={s.id} className={offTopic ? `${styles.line} ${styles.offTopic}` : styles.line} data-line={i + 1}>
              {offTopic && <p className="row-meta">{t("speakers.offTopic")}</p>}
              {r?.removed ? (
                <p className="row-meta">{t("speakers.removed")}</p>
              ) : (
                <p className={styles.text} lang={lang} onPointerDown={() => startPress(s.id)} onPointerUp={endPress}
                  onPointerLeave={endPress} onPointerCancel={endPress} onContextMenu={(e) => e.preventDefault()}>
                  {r?.line ? <span className={styles.black}>{HIDDEN}</span> : units(s.text).map((unit, index) =>
                    isWord(unit) ? (
                      <button key={index} type="button" aria-pressed={!!r?.words?.has(index)}
                        className={r?.words?.has(index) ? `${styles.word} ${styles.black}` : styles.word}
                        onClick={() => { if (!press.current.fired) toggleWord(s.id, index); }}>
                        {unit}
                      </button>
                    ) : unit)}
                </p>
              )}
              <div className="actions">
                {offTopic && !r?.removed && (
                  <button type="button" className="button button-ghost" onClick={() => redact(s.id, { removed: true })}>
                    {t("speakers.remove", { n: i + 1 })}
                  </button>
                )}
                {!offTopic && !r?.line && (
                  <button type="button" className="button button-ghost" onClick={() => redact(s.id, { line: true })}>
                    <EyeOff size={18} strokeWidth={1.75} aria-hidden="true" /> {t("speakers.hideLine", { n: i + 1 })}
                  </button>
                )}
                {changed && (
                  <button type="button" className="button button-ghost"
                    onClick={() => setRedactions((all) => ({ ...all, [s.id]: { id: s.id } }))}>
                    <Undo2 size={18} strokeWidth={1.75} aria-hidden="true" /> {t(r?.removed ? "speakers.keep" : "speakers.undo", { n: i + 1 })}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {failed && <p className="notice" role="alert">{t("speakers.failed")}</p>}
      {next.segments.length === 0 && <p className="notice" role="alert">{t("speakers.empty")}</p>}
      <div className={styles.footer}>
        <button type="button" className="button button-primary button-large" disabled={busy || next.segments.length === 0}
          onClick={() => void save()}>
          {t("speakers.continue")} <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button type="button" className="button button-ghost" disabled={busy} onClick={onClose}>{t("speakers.later")}</button>
      </div>
    </section>
  );
}
