"use client";

import { Phone, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import { useReadAloud } from "@/components/emergency/useReadAloud";
import { LoadingState } from "@/components/ui/StateView";
import { closeRequest, getRequest, type BloodError, type RequesterView } from "@/lib/account/blood";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { useI18n } from "@/lib/i18n/context";
import { formatDateTime, formatNumber } from "@/lib/i18n/t";
import { RequestDetails, RequestError } from "./RequestUI";
import styles from "./request.module.css";

const POLL_MS = 30_000;
const counts = ["notified", "accepted", "declined"] as const;

export function RequestStatus({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const session = useSession();
  const [view, setView] = useState<RequesterView | null>(null);
  const [error, setError] = useState<BloodError | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [closing, setClosing] = useState(false);
  const [revision, setRevision] = useState(0);
  const version = useRef(0);
  const opener = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const readAloud = useReadAloud();
  useReturnFocus(confirm, opener);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);
    let timer: ReturnType<typeof setInterval> | undefined;
    let inFlight = false;
    async function refresh() {
      if (inFlight || signal.aborted || document.visibilityState !== "visible") return;
      inFlight = true;
      const token = version.current;
      try {
        const result = await getRequest(id, signal);
        if (signal.aborted || token !== version.current) return;
        if (result.ok && "counts" in result.value) {
          setView(result.value);
          setError(null);
        } else {
          const reason = result.ok ? "NOT_FOUND" : result.code;
          if (reason === "NOT_FOUND" || reason === "REQUEST_EXPIRED" || reason === "UNAUTHENTICATED" || reason === "FORBIDDEN") setView(null);
          setError(reason);
        }
      } finally {
        inFlight = false;
      }
    }
    function visible() {
      clearInterval(timer);
      if (document.visibilityState !== "visible" || signal.aborted) return;
      void refresh();
      timer = setInterval(() => void refresh(), POLL_MS);
    }
    document.addEventListener("visibilitychange", visible);
    visible();
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [id, revision, session]);

  useEffect(() => { if (confirm) cancel.current?.focus(); }, [confirm]);

  async function close() {
    if (closing || !view || session.signal.aborted) return;
    version.current += 1;
    setClosing(true);
    setError(null);
    const result = await closeRequest(id, session.signal);
    if (session.signal.aborted) return;
    version.current += 1;
    setClosing(false);
    if (result.ok) {
      setView({ ...view, status: result.value.status });
      setConfirm(false);
      setRevision((n) => n + 1);
      heading.current?.focus();
    } else setError(result.code);
  }

  if (!view) return error ? (
    <section className={`card glass ${styles.card}`}>
      <RequestError code={error} />
      {error !== "NOT_FOUND" && <button type="button" className="button" onClick={() => {
        setError(null);
        setRevision((n) => n + 1);
      }}>{t("bloodRequest.retry")}</button>}
    </section>
  ) : <LoadingState />;

  const status = t(`bloodRequest.status.${view.status}`);
  const statusLine = t("bloodRequest.statusLine", {
    status, notified: formatNumber(view.counts.notified, locale), accepted: formatNumber(view.counts.accepted, locale),
    declined: formatNumber(view.counts.declined, locale),
  });

  return (
    <>
      <section className={`card glass ${styles.card}`}>
        <h2 ref={heading} tabIndex={-1}>{t("bloodRequest.track")}</h2>
        <div role="status" aria-live="polite" aria-atomic="true" className={styles.card}>
          <strong className={styles.state} data-open={view.status === "open"}>{status}</strong>
          {view.status === "open" && <p className="muted">{t("bloodRequest.expiry", { time: formatDateTime(view.expiresAt, locale) })}</p>}
          <dl className={styles.stats}>
            {counts.map((key) => (
              <div className={styles.stat} key={key}>
                <dt>{t(`bloodRequest.${key}`)}</dt>
                <dd>{formatNumber(view.counts[key], locale)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <RequestDetails request={view} />
        <div className="actions">
          <button type="button" className="button" disabled={readAloud.busy} onClick={() => readAloud.play(statusLine, locale)}>
            <Volume2 size={18} aria-hidden="true" /> {t("bloodRequest.read")}
          </button>
          {readAloud.busy && <button type="button" className="button" onClick={readAloud.stop}>{t("bloodRequest.stop")}</button>}
          {view.status === "open" && <button ref={opener} type="button" className="button" disabled={confirm || closing}
            onClick={() => setConfirm(true)}>{t("bloodRequest.close")}</button>}
        </div>
        {readAloud.speakingText && <p className="caption" lang={locale}>{readAloud.speakingText}</p>}
        {(readAloud.state === "error" || readAloud.state === "blocked") && <p role="status">{t("bloodRequest.readError")}</p>}
        {confirm && (
          <div role="group" aria-label={t("bloodRequest.confirmClose")} className={styles.card}>
            <p>{t("bloodRequest.confirmClose")}</p>
            <div className="actions">
              <button ref={cancel} type="button" className="button" disabled={closing} onClick={() => setConfirm(false)}>{t("bloodRequest.cancel")}</button>
              <button type="button" className="button button-primary" disabled={closing} onClick={() => void close()}>{t("bloodRequest.close")}</button>
            </div>
          </div>
        )}
        {error && <RequestError code={error} />}
      </section>
      <section className={`card glass ${styles.card}`}>
        <h2>{t("bloodRequest.contacts")}</h2>
        <p className="muted">{t("bloodRequest.contacts.hint")}</p>
        {view.acceptedDonors.length ? (
          <ul className={styles.contacts}>
            {view.acceptedDonors.map((donor, index) => (
              <li className={styles.contact} key={index}>
                <div><strong>{donor.firstName}</strong><br /><bdi>{donor.phone}</bdi></div>
                <a href={`tel:${donor.phone}`} className="button">
                  <Phone size={16} aria-hidden="true" /> {t("bloodRequest.call", { name: donor.firstName })}
                </a>
              </li>
            ))}
          </ul>
        ) : <p>{t("bloodRequest.contacts.none")}</p>}
      </section>
    </>
  );
}
