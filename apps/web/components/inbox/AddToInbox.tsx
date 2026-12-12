"use client";

import { Mic, Square } from "lucide-react";
import { type DragEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { cleanText } from "@/lib/consultation/segments";
import { type InboxInput, MAX_INBOX_CHARS } from "@/lib/db/inbox";
import type { LocaleCode } from "@/lib/db/profiles";
import { type IngestFailure, refuseFile, transcribeInboxFile } from "@/lib/inbox/ingest";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { cloudAvailable, cloudGrant, cloudSpeechActive } from "@/lib/voice/cloudSpeech";
import { attachLifecycle, browserDeps, COMMAND, COMMAND_LIMIT_MS, CONSULTATION, ConsultationRecorder, type Failure, LIMIT_MS } from "@/lib/voice/recorder";
import { LANG, LOCALE_NAMES } from "../consultation/labels";
import { useProfiles, useSession } from "../ProfileProvider";
import styles from "./InboxOverhaul.module.css";

type Mode = "record" | "upload" | "text";
type Msg = { kind: "ok" | "error"; key: MessageKey };

const FAIL: Record<IngestFailure | Failure, MessageKey> = {
  type: "inbox.fail.type",
  size: "inbox.fail.size",
  empty: "inbox.fail.empty",
  attestation: "inbox.fail.attestation",
  stale: "inbox.fail.stale",
  too_long: "inbox.fail.too_long",
  no_speech: "inbox.fail.no_speech",
  rejected: "inbox.fail.rejected",
  unavailable: "inbox.fail.unavailable",
  invalid_reply: "inbox.fail.invalid_reply",
  denied: "inbox.fail.denied",
  no_mic: "inbox.fail.no_mic",
  unsupported: "inbox.fail.unsupported",
  recorder: "inbox.fail.recorder",
  too_large: "inbox.fail.too_large",
};

const MODES: { id: Mode; label: MessageKey }[] = [
  { id: "record", label: "inbox.mode.record" },
  { id: "upload", label: "inbox.mode.upload" },
  { id: "text", label: "inbox.mode.text" },
];

const noopSubscribe = () => () => {};
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// Adds one item to the active profile's inbox. Audio lives in memory only and is dropped once
// the text comes back; the item stores text, never the recording. The parent keys this by session.
export function AddToInbox({ onAdded, embedded = false }: { onAdded: () => void; embedded?: boolean }) {
  const t = useT();
  const { active, inbox, session: manager } = useProfiles();
  const session = useSession();
  const [mode, setMode] = useState<Mode>("record");
  const [locale, setLocale] = useState<LocaleCode>(active?.locale ?? "en-IN");
  const [consult, setConsult] = useState(false);
  const [attested, setAttested] = useState(false);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg | null>(null);
  const ticket = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const [, setTick] = useState(0);
  const [cloud, setCloud] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    void cloudAvailable(fetch, ac.signal).then(() => !ac.signal.aborted && setCloud(cloudSpeechActive(session.profileId, consult ? "consultation_stt" : "short_stt")));
    return () => ac.abort();
  }, [consult, session]);

  const add = async (value: Omit<InboxInput, "externalRef">): Promise<boolean> => {
    if (!inbox) return false;
    try {
      await manager.commit(session, (pid) => inbox.add(pid, { ...value, externalRef: null }));
      setMsg({ kind: "ok", key: "inbox.added" });
      onAdded();
      return true;
    } catch {
      if (manager.isCurrent(session)) setMsg({ kind: "error", key: "inbox.addFailed" });
      return false;
    }
  };

  // A new recorder when the consultation choice changes, because its mode fixes the limit and the attestation rule.
  const rec = useMemo(() => {
    const deps = browserDeps();
    return deps ? new ConsultationRecorder(session, (s) => manager.isCurrent(s), locale, deps, consult ? CONSULTATION : COMMAND, () => cloudGrant(session.profileId, consult ? "consultation_stt" : "short_stt")) : null;
    // The language is passed again when recording starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consult, session, manager]);
  useEffect(() => (rec ? attachLifecycle(rec, window, document) : undefined), [rec]);
  const snap = useSyncExternalStore(
    rec?.subscribe ?? noopSubscribe,
    () => rec?.snapshot() ?? null,
    () => null,
  );
  const phase = snap?.phase ?? "idle";
  const listening = phase === "listening";
  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 250);
    return () => window.clearInterval(id);
  }, [listening]);

  useEffect(() => {
    if (!rec) return;
    return rec.subscribe((s) => {
      if (s.phase !== "done" || !s.result) return;
      const heard = cleanText(s.result.segments.map((x) => cleanText(x.text)).join(" ")).slice(0, MAX_INBOX_CHARS);
      const place = s.result.source === "cloud" ? "cloud" : "local";
      rec.reset();
      if (heard) void add({ source: "voice_note", text: heard, locale, processingPlace: place });
    });
    // `add` closes over stable repository and session values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec, locale]);

  const needAttest = consult && !attested;
  const working = phase === "requesting" || phase === "stopping" || phase === "transcribing";

  const start = () => {
    if (!rec || needAttest) return;
    setMsg(null);
    rec.reset();
    rec.begin();
    if (consult) rec.attest(true);
    void rec.start(locale);
  };

  const pick = (f: File | null) => {
    setMsg(null);
    if (!f) return setFile(null);
    const refused = refuseFile(f);
    if (refused) {
      setFile(null);
      if (input.current) input.current.value = "";
      return setMsg({ kind: "error", key: FAIL[refused] });
    }
    setFile(f);
  };

  const upload = async () => {
    if (!file || busy) return;
    const mine = ++ticket.current;
    setBusy(true);
    setMsg(null);
    const r = await transcribeInboxFile(file, {
      session,
      isCurrent: (s) => manager.isCurrent(s),
      locale,
      isConsultation: consult,
      participantAttestation: attested,
      cloud: cloudSpeechActive(session.profileId, consult ? "consultation_stt" : "short_stt"),
      grant: cloudGrant(session.profileId, consult ? "consultation_stt" : "short_stt"),
      fetch: (...a) => fetch(...a),
    });
    if (ticket.current !== mine) return;
    setBusy(false);
    if (!r.ok) return r.failure === "stale" ? undefined : setMsg({ kind: "error", key: FAIL[r.failure] });
    setFile(null);
    if (input.current) input.current.value = "";
    await add({ source: "file", text: r.text, locale, processingPlace: r.processingPlace });
  };

  const submitText = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = cleanText(text);
    if (!clean || busy) return;
    if (await add({ source: "text", text: clean, locale, processingPlace: "device" })) setText("");
  };

  return (
    <section className={embedded ? "form" : "card glass form"} aria-label={embedded ? t("inbox.add.heading") : undefined} aria-labelledby={embedded ? undefined : "inbox-add-heading"}>
      {!embedded && (
        <h2 id="inbox-add-heading" className="section-heading">
          {t("inbox.add.heading")}
        </h2>
      )}
      <div className="chip-row" role="radiogroup" aria-label={t("inbox.mode.aria")}>
        {MODES.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} className="chip" onClick={() => { rec?.cancel(); setMode(m.id); setMsg(null); }}>
            {t(m.label)}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="inbox-locale" className="field-label">
          {t("inbox.language")}
        </label>
        <select id="inbox-locale" className="select" value={locale} onChange={(e) => setLocale(e.target.value as LocaleCode)}>
          {Object.entries(LOCALE_NAMES).map(([code, name]) => (
            <option key={code} value={code} lang={LANG[code as LocaleCode]}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {mode !== "text" && (
        <div className="field">
          <label className="choice">
            <input type="checkbox" checked={consult} disabled={working || listening} onChange={(e) => { setConsult(e.target.checked); setAttested(false); }} />
            {t("inbox.consult.label")}
          </label>
          {consult && (
            <label className="choice">
              <input type="checkbox" checked={attested} disabled={working || listening} onChange={(e) => setAttested(e.target.checked)} />
              {t("inbox.consult.attest")}
            </label>
          )}
          {needAttest && <p className="hint">{t("inbox.consult.need")}</p>}
          <p className="hint">{t(cloud ? "inbox.place.cloud" : "inbox.place.local")}</p>
        </div>
      )}
      {mode === "record" &&
        (rec ? (
          <div className="actions">
            <p className="hint">{t("inbox.record.limit", { seconds: (consult ? LIMIT_MS : COMMAND_LIMIT_MS) / 1000 })}</p>
            {listening ? (
              <>
                <p className="record-state" role="status">
                  <Mic size={18} aria-hidden="true" /> {t("inbox.record.listening", { time: clock(rec.elapsed()) })}
                </p>
                <button type="button" className="button button-danger" onClick={() => rec.stop()}>
                  <Square size={16} aria-hidden="true" /> {t("inbox.record.stop")}
                </button>
              </>
            ) : working ? (
              <>
                <p className="hint" role="status">{t("inbox.record.working")}</p>
                <button type="button" className="button" onClick={() => rec.cancel()}>
                  {t("inbox.record.cancel")}
                </button>
              </>
            ) : (
              <button type="button" className="button button-primary button-large" disabled={needAttest} onClick={start}>
                <Mic size={18} strokeWidth={1.75} aria-hidden="true" /> {t("inbox.record.start")}
              </button>
            )}
            {phase === "error" && snap?.failure && (
              <p className="notice" role="alert">
                {t(FAIL[snap.failure])}
              </p>
            )}
          </div>
        ) : (
          <p className="hint">{t("inbox.record.unsupported")}</p>
        ))}
      {mode === "upload" && (
        <div
          className={`form ${styles.dropZone} ${dragActive ? styles.dropZoneActive : ""}`}
          onDragOver={(e: DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            if (!dragActive) setDragActive(true);
          }}
          onDragEnter={(e: DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={(e: DragEvent<HTMLDivElement>) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragActive(false);
          }}
          onDrop={(e: DragEvent<HTMLDivElement>) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0] ?? null;
            if (dropped) pick(dropped);
          }}
        >
          <label htmlFor="inbox-file" className="field-label">
            {t("inbox.upload.choose")}
          </label>
          <input id="inbox-file" ref={input} className="input" type="file" accept=".ogg,.opus,.m4a,.mp3,.wav,.webm,audio/*" onChange={(e) => pick(e.target.files?.[0] ?? null)} />
          {file && <p className="row-meta">{t("inbox.upload.chosen", { name: file.name })}</p>}
          <button type="button" className="button button-primary button-large" disabled={!file || busy || needAttest} onClick={() => void upload()}>
            {t(busy ? "inbox.upload.working" : "inbox.upload.submit")}
          </button>
        </div>
      )}
      {mode === "text" && (
        <form className="form" onSubmit={(e) => void submitText(e)}>
          <label htmlFor="inbox-text" className="field-label">
            {t("inbox.text.label")}
          </label>
          <textarea id="inbox-text" className="textarea" lang={LANG[locale]} maxLength={MAX_INBOX_CHARS} value={text} onChange={(e) => setText(e.target.value)} />
          <span className="hint">{t("inbox.text.count", { count: text.length, max: MAX_INBOX_CHARS })}</span>
          <button type="submit" className="button button-primary button-large" disabled={!text.trim()}>
            {t("inbox.text.submit")}
          </button>
        </form>
      )}
      {msg && (
        <p className={msg.kind === "error" ? "notice" : "hint"} role={msg.kind === "error" ? "alert" : "status"}>
          {t(msg.key)}
        </p>
      )}
    </section>
  );
}
