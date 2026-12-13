"use client";

import { Phone, Volume2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { CardView, CompactCard } from "@/components/emergency/CardView";
import { EmergencyDictation } from "@/components/emergency/EmergencyDictation";
import { useReadAloud } from "@/components/emergency/useReadAloud";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { useAccount } from "@/lib/account/useAccount";
import type { MessageKey } from "@/lib/i18n/messages";
import type { MedicationPlan } from "@/lib/db/plans";
import { cardRowForSpeech, cardRows } from "@/lib/emergency/card";
import { sosRecipients } from "@/lib/emergency/sosMessage";
import { smsBridgeAvailable } from "@/lib/platform/sms";
import { useT, useTFor } from "@/lib/i18n/context";
import { syncEmergencyCard } from "@/lib/sharing/emergencyCard";
import { buildBystanderScript, type BystanderFacts } from "@/lib/sos/bystanderScript";
import { EXTRA_MAX, buildScript } from "@/lib/sos/script";
import { WINDOW_MS, type SosAlert } from "@/lib/sos/machine";
import { ContactTexts } from "./ContactTexts";
import { LocationChoice } from "./LocationChoice";
import { SosCountdown } from "./SosCountdown";
import styles from "./Sos.module.css";
import type { SosController } from "./useSos";

const noop = () => {};
const TERMINAL: SosAlert["kind"][] = ["sent", "queued", "cancelled", "none", "failed", "device_only"];

const STATUS: Partial<Record<SosAlert["kind"], MessageKey>> = {
  sending: "sos.alert.sending",
  queued: "sos.status.queued",
  device_only: "sos.alert.deviceOnly",
  cancelled: "sos.alert.cancelled",
  none: "sos.alert.none",
};

export function SosScreen({ sos, bystander = false }: { sos: SosController; bystander?: boolean }) {
  const t = useT();
  const { active, plans, session: manager } = useProfiles();
  const session = useSession();
  const { status: account, user } = useAccount();
  const userId = user?.id ?? null;
  const readAloud = useReadAloud();
  const root = useRef<HTMLDivElement>(null);
  const cardSynced = useRef<string | null>(null);
  const { state, now, dispatch } = sos;
  const alert = state.phase === "active" ? state.alert : null;
  const kind = alert?.kind;
  const terminal = !!kind && TERMINAL.includes(kind);

  const [medicines, setMedicines] = useState<MedicationPlan[] | null>(null);
  const [place, setPlace] = useState("");
  const [happened, setHappened] = useState("");
  const [relation, setRelation] = useState("");
  const [age, setAge] = useState("");
  const [confirmed, setConfirmed] = useState<BystanderFacts["confirmed"]>([]);
  const [cardOpen, setCardOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useReturnFocus(true);

  useEffect(() => {
    if (!plans || !active) return;
    let live = true;
    void plans.listActive(active.id).then(
      (rows) => live && !session.signal.aborted && setMedicines(rows.filter((r) => r.profileId === active.id)),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [plans, active, session]);

  // Keep the family's copy of the card current once per profile when SOS opens. Skips itself when offline, signed out or unlinked.
  useEffect(() => {
    if (!plans || !active || !userId || cardSynced.current === active.id) return;
    cardSynced.current = active.id;
    const profile = active;
    void plans.listActive(profile.id).then(
      (medicines) => {
        if (!session.signal.aborted) void syncEmergencyCard({ manager, session, profile, medicines, userId }, session.signal);
      },
      () => {},
    );
  }, [plans, active, userId, manager, session]);

  // Focus Cancel in the window, otherwise the screen itself, so focus is never lost when Cancel disappears.
  useEffect(() => {
    const target = root.current?.querySelector<HTMLElement>("[data-autofocus]") ?? root.current;
    target?.focus();
  }, [kind]);

  const saved = active?.emergencyCard;
  const cardLocale = saved?.cardLocale ?? active?.locale ?? "en-IN";
  const cardT = useTFor(cardLocale);
  const rows = useMemo(() => (active && saved ? cardRows(saved, { profile: active, medicines, now: new Date(), t: cardT }) : []), [active, saved, medicines, cardT]);
  // About someone else (or unclear): the active card and its script stay hidden until an explicit press.
  const showCard = !bystander || revealed;
  const visibleRows = useMemo(() => (showCard ? rows : []), [showCard, rows]);
  const script = bystander
    ? buildBystanderScript(cardLocale, { relation, age, place, happened, confirmed }, cardT)
    : buildScript(visibleRows, cardLocale, { place, happened }, cardT);

  function spokenScriptText() {
    if (bystander) return script.text;
    const speechRows = visibleRows.map((row) => cardRowForSpeech(row, cardLocale));
    return buildScript(speechRows, cardLocale, { place, happened }, cardT).text;
  }

  const close = () => dispatch({ type: "close" });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && terminal) return close();
    if (e.key !== "Tab" || !root.current) return;
    const items = [...root.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex="0"]')].filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === root.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const remaining = alert?.kind === "window" && state.phase === "active" ? Math.max(0, Math.min(WINDOW_MS / 1000, Math.ceil((alert.deadline - now) / 1000))) : 0;
  const signedIn = account === "signed_in" && !!active;
  const recipients = sosRecipients(saved);
  const autoText = smsBridgeAvailable() && saved?.sosAutoText === true && recipients.length > 0;
  // ContactTexts already shows the cancelled line when there are contacts.
  const statusKey = kind && !(kind === "cancelled" && recipients.length > 0) ? STATUS[kind] : undefined;
  const showCountdown = alert?.kind === "window" && (signedIn || autoText);

  return createPortal(
    <div ref={root} className={styles.screen} role="dialog" aria-modal="true" aria-label={t("sos.screen.label")} tabIndex={-1} onKeyDown={onKeyDown}>
      <div className={styles.top}>
        <h2 className={styles.title}>{t("sos.screen.label")}</h2>
        {terminal && (
          <button type="button" className="icon-button" aria-label={t("sos.close")} onClick={close}>
            <X size={22} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      <a href="tel:112" className={`${styles.call} ${styles.call112}`}>
        <Phone size={30} strokeWidth={2} aria-hidden="true" />
        {t("sos.call112")}
      </a>

      {showCountdown && <SosCountdown remaining={remaining} messageKey={signedIn ? "sos.alert.window" : "sos.texts.window"} onCancel={() => dispatch({ type: "cancelAlert" })} />}
      {/* Contact names and numbers are card data: until the press, only a name-free line, so auto-texts are never silent. */}
      {showCard && <ContactTexts recipients={recipients} locale={cardLocale} location={sos.sharedLocation} texts={sos.texts} cancelled={kind === "cancelled"} />}
      {!showCard && recipients.length > 0 && (
        <p role="status" className={styles.status}>
          {t(kind === "cancelled" ? "sos.alert.cancelled" : sos.texts === "sent" ? "sos.bystander.textsSent" : sos.texts === "failed" ? "sos.bystander.textsFailed" : "sos.bystander.texts")}
        </p>
      )}
      {!showCard && (
        <div className={styles.details}>
          <p className={styles.fixed}>{t("sos.bystander.note")}</p>
          {(rows.length > 0 || recipients.length > 0) && (
            <button type="button" className="button button-large" onClick={() => setRevealed(true)}>
              {t("sos.bystander.show", { name: active?.displayName ?? "" })}
            </button>
          )}
        </div>
      )}
      {visibleRows.length > 0 && <CompactCard rows={rows} cardLocale={cardLocale} expanded={cardOpen} onToggle={() => setCardOpen((v) => !v)} controls="sos-full-card" />}
      {cardOpen && visibleRows.length > 0 && (
        <div id="sos-full-card">
          <CardView rows={rows} cardLocale={cardLocale} title={cardT("visit.emergency.heading")} />
        </div>
      )}

      {alert?.kind === "window" && <LocationChoice sos={sos} />}
      {kind === "none" && !signedIn && <p role="status">{t(account === "signed_out" ? "sos.preview.signedOut" : "sos.status.failed")}</p>}
      {(signedIn || kind === "device_only" || kind === "queued" || kind === "sent" || kind === "failed") && (
        <div role="status" aria-live="polite">
          {statusKey && <p className={styles.status}>{t(statusKey)}</p>}
          {alert?.kind === "sent" && <p className={styles.status}>{t("sos.status.sent", { count: alert.recipients })}</p>}
          {alert?.kind === "failed" && <p className={styles.status}>{t("sos.status.failed")}</p>}
        </div>
      )}

      <a href="tel:108" className={`${styles.call} ${styles.call108}`}>
        <Phone size={22} strokeWidth={2} aria-hidden="true" />
        {t("sos.call108")}
      </a>
      <p className={styles.fixed}>{t("sos.fixed")}</p>

      <details className={styles.details} open={bystander}>
        <summary>{t("sos.details")}</summary>
        <div className={styles.detailBody}>
          {bystander ? ([
            ["relation", t("sos.fact.relation"), relation, setRelation],
            ["age", t("sos.fact.age"), age, setAge],
            ["place", t("sos.place.label"), place, setPlace],
            ["happened", t("sos.happened.label"), happened, setHappened],
          ] as const).map(([field, label, value, setValue]) => (
            <div key={field}>
              <label className="field">
                <span className="field-label">{label}</span>
                <input className="input" maxLength={EXTRA_MAX} value={value} disabled={readAloud.busy} onChange={e => {
                  setValue(e.target.value);
                  setConfirmed(prev => prev.filter(key => key !== field));
                }} />
              </label>
              <label>
                <input type="checkbox" checked={confirmed.includes(field)} disabled={!value.trim() || readAloud.busy}
                  onChange={e => {
                    const checked = e.target.checked;
                    setConfirmed(prev => checked ? [...prev, field] : prev.filter(key => key !== field));
                  }} />
                {t("sos.fact.include")} <span className="visually-hidden">{label}</span>
              </label>
            </div>
          )) : (
            <>
              <label className="field">
                <span className="field-label">{t("sos.place.label")}</span>
                <input className="input" value={place} maxLength={EXTRA_MAX} onChange={(e) => setPlace(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">{t("sos.happened.label")}</span>
                <input className="input" value={happened} maxLength={EXTRA_MAX} onChange={(e) => setHappened(e.target.value)} />
              </label>
              <EmergencyDictation locale={cardLocale} disabled={false} onActive={noop} onText={(text) => setHappened(text.replace(/\s+/g, " ").slice(0, EXTRA_MAX))} />
            </>
          )}
          {script.text && (
            <>
              <div className="actions">
                <button type="button" className="button button-large" disabled={readAloud.busy} onClick={() => readAloud.play(spokenScriptText(), cardLocale)}>
                  <Volume2 size={20} strokeWidth={1.75} aria-hidden="true" />
                  {t("sos.read")}
                </button>
                {readAloud.busy && (
                  <button type="button" className="button button-large" onClick={readAloud.stop}>
                    {t("sos.stop")}
                  </button>
                )}
              </div>
              <p className={`emergency-caption ${styles.caption}`} lang={cardLocale}>
                {readAloud.speakingText ?? script.text}
              </p>
            </>
          )}
        </div>
      </details>
    </div>,
    document.body,
  );
}
