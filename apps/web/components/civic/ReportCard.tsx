"use client";

import { ExternalLink, Phone, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import {
  CYBERCRIME_PORTAL_URL, HELPLINE_1930, REPORT_FIELD_NAMES, REPORT_FIELDS, Report1930Input,
  reportReadoutText, type ReportField,
} from "@/lib/civic/report1930";
import { allBlocks } from "@/lib/civic/guides";
import type { StoredCivicCard } from "@/lib/db/civicCards";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDateTime } from "@/lib/i18n/t";
import { SpeechPlayer, type PlayerState } from "@/lib/voice/player";
import { CitedGuidance } from "./CitedGuidance";
import styles from "./civic.module.css";

const immediate = allBlocks().find(({ block }) => block.id === "report-cyber-fraud-1930.helpline.2");

export function ReportCard() {
  const session = useSession();
  return <ReportEditor key={session.id} />;
}

function ReportEditor() {
  const { active, civicCards, session: manager } = useProfiles();
  const session = useSession();
  const { locale, t } = useI18n();
  const [draft, setDraft] = useState<Report1930Input>({});
  const [saved, setSaved] = useState<StoredCivicCard[] | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const [caption, setCaption] = useState("");
  const [audio, setAudio] = useState<PlayerState>("idle");
  const opener = useRef<HTMLButtonElement>(null);
  const savedSection = useRef<HTMLHeadingElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const draftHeading = useRef<HTMLHeadingElement>(null);
  useReturnFocus(confirmId !== null, opener);
  const [player] = useState(() => new SpeechPlayer({
    preferDeviceVoice: true,
    // Report details are private. A missing device voice may never trigger a network request.
    fetch: async () => { throw new Error("Device speech unavailable"); },
    createAudio: () => new Audio(),
    createUrl: (blob) => URL.createObjectURL(blob),
    revokeUrl: (url) => URL.revokeObjectURL(url),
    onState: setAudio,
  }));

  useEffect(() => () => player.stop(), [player]);

  useEffect(() => {
    if (!session.profileId || !civicCards) return;
    let cancelled = false;
    void civicCards.list(session.profileId).then(
      (rows) => { if (!cancelled && !session.signal.aborted) setSaved(rows); },
      () => { if (!cancelled && !session.signal.aborted) setNotice("civic.report.error"); },
    );
    return () => { cancelled = true; };
  }, [session, civicCards]);

  useEffect(() => {
    if (confirmId) cancel.current?.focus();
  }, [confirmId]);

  const parsed = Report1930Input.safeParse(draft);
  const hasInput = REPORT_FIELD_NAMES.some((key) => draft[key]?.trim());
  const preview = parsed.success ? reportReadoutText(parsed.data, locale) : "";
  const speaking = audio === "playing" || audio === "loading";

  function change(key: ReportField, value: string) {
    player.stop();
    setCaption("");
    setDraft((previous) => ({ ...previous, [key]: value }));
  }

  async function save() {
    if (!civicCards || !parsed.success || pending || saved === null) return;
    setPending(true);
    setNotice(null);
    try {
      const row = await manager.commit(session, (id) => civicCards.save(id, parsed.data));
      player.stop();
      setCaption("");
      setDraft({});
      setSaved((previous) => [row, ...(previous ?? [])]);
      setNotice("civic.report.saved");
    } catch {
      if (!session.signal.aborted) setNotice("civic.report.error");
    } finally {
      if (!session.signal.aborted) setPending(false);
    }
  }

  async function remove(id: string) {
    if (!civicCards || pending) return;
    player.stop();
    setCaption("");
    setPending(true);
    setNotice(null);
    try {
      await manager.commit(session, (profileId) => civicCards.remove(profileId, id));
      setSaved((previous) => previous?.filter((row) => row.id !== id) ?? null);
      setConfirmId(null);
      setNotice("civic.report.deleted");
      savedSection.current?.focus();
    } catch {
      if (!session.signal.aborted) setNotice("civic.report.error");
    } finally {
      if (!session.signal.aborted) setPending(false);
    }
  }

  function load(row: StoredCivicCard) {
    player.stop();
    setCaption("");
    setDraft(Object.fromEntries(REPORT_FIELD_NAMES.map((key) => [key, row[key] ?? ""])));
    draftHeading.current?.focus();
  }

  function read(text: string) {
    if (!text || session.signal.aborted) return;
    setCaption(text);
    void player.speak(text, locale, session.signal);
  }

  return (
    <div className="stack">
      <section className="card glass stack">
        <h2>{t("civic.report.urgent")}</h2>
        <div className="actions">
          <a href={`tel:${HELPLINE_1930}`} className="button button-primary">
            <Phone size={18} aria-hidden="true" /> {t("civic.report.call")}
          </a>
          <a href={CYBERCRIME_PORTAL_URL} target="_blank" rel="noopener noreferrer" className="button">
            <ExternalLink size={18} aria-hidden="true" /> {t("civic.report.portal")}
          </a>
        </div>
        {immediate && <CitedGuidance {...immediate} />}
      </section>
      <section className="card glass stack">
        <h2 ref={draftHeading} tabIndex={-1}>{t("civic.report.prepare")}</h2>
        <p>{t("civic.report.optional")}</p>
        <p className="muted">{t("civic.report.local")}</p>
        {!session.profileId && <p>{t("civic.report.temp")}</p>}
        <p id="report-secrets" className="muted">{t("civic.report.secret")}</p>
        <div className={styles.options}>
          {REPORT_FIELD_NAMES.map((key) => (
            <label className="field" key={key}>
              {t(REPORT_FIELDS[key].label)}
              {key === "notes" ? (
                <textarea className="textarea" rows={2} maxLength={REPORT_FIELDS[key].max} value={draft[key] ?? ""}
                  aria-describedby="report-secrets" autoComplete="off" onChange={(e) => change(key, e.target.value)} />
              ) : (
                <input className="input" type="text" inputMode={key === "amount" ? "decimal" : key === "accountHint" ? "numeric" : undefined}
                  maxLength={REPORT_FIELDS[key].max} value={draft[key] ?? ""} autoComplete="off"
                  aria-describedby="report-secrets" onChange={(e) => change(key, e.target.value)} />
              )}
            </label>
          ))}
        </div>
        {hasInput && !parsed.success && <p role="status">{t("civic.report.invalid")}</p>}
        {preview && (
          <>
            <h3>{t("civic.report.preview")}</h3>
            <p className={styles.readout} lang={locale}>{preview}</p>
          </>
        )}
        <div className="actions">
          {session.profileId && <button type="button" className="button button-primary" disabled={!parsed.success || pending || saved === null}
            onClick={() => void save()}>{t("civic.report.save")}</button>}
          <button type="button" className="button" disabled={!preview || speaking} onClick={() => read(preview)}>
            <Volume2 size={18} aria-hidden="true" /> {t("civic.report.read")}
          </button>
          {speaking && <button type="button" className="button" onClick={() => player.stop()}>{t("civic.report.stop")}</button>}
        </div>
        {(audio === "error" || audio === "blocked") && <p role="status">{t("civic.report.audioUnavailable")}</p>}
        {caption && <p className={`caption ${styles.readout}`} lang={locale} aria-live="polite">{caption}</p>}
        <p role="status">{notice && t(notice)}</p>
      </section>
      {session.profileId && (
        <section className="card glass stack">
          <h2 ref={savedSection} tabIndex={-1}>{t("civic.report.savedList")}</h2>
          {saved?.length === 0 && <p>{t("civic.report.empty")}</p>}
          {saved?.map((row) => (
            <div key={row.id} className="stack">
              <p>{t("civic.report.savedEntry", {
                date: row.createdAt ? formatDateTime(row.createdAt, locale, active?.timezone) : row.occurredAt ?? "",
              })}</p>
              <p className={styles.readout} lang={locale}>{reportReadoutText(row, locale)}</p>
              <div className="actions">
                <button type="button" className="button" disabled={pending || confirmId !== null} onClick={() => load(row)}>
                  {t("civic.report.prepare")}
                </button>
                <button type="button" className="button" disabled={pending || confirmId !== null}
                  onClick={(event) => { opener.current = event.currentTarget; setConfirmId(row.id); }}>{t("civic.report.delete")}</button>
              </div>
              {confirmId === row.id && (
                <div role="group" aria-label={t("civic.report.confirm")}>
                  <p>{t("civic.report.confirm")}</p>
                  <div className="actions">
                    <button ref={cancel} type="button" className="button" disabled={pending} onClick={() => setConfirmId(null)}>
                      {t("civic.report.cancel")}
                    </button>
                    <button type="button" className="button" disabled={pending} onClick={() => void remove(row.id)}>
                      {t("civic.report.delete")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
