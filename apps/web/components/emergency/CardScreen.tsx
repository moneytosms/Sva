"use client";

import { ChevronDown, HeartPulse, Languages, Pencil, Phone, Printer, Share2, Volume2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { flushSync } from "react-dom";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { LANGUAGES } from "@/components/settings/LanguageSection";
import type { MedicationPlan } from "@/lib/db/plans";
import type { LocaleCode, Profile } from "@/lib/db/profiles";
import { cardRowForSpeech, cardRows, cardText, qrCardText } from "@/lib/emergency/card";
import { renderCardImage, renderCardPdf } from "@/lib/emergency/image";
import { emergencyQrMatrix, fitQrText } from "@/lib/emergency/qr";
import { shareCard } from "@/lib/emergency/share";
import { useT, useTFor } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { fmtDateLong, localDateIn } from "@/lib/plan/dates";
import { CardEditor } from "./CardEditor";
import { CardView, type PrintSize } from "./CardView";
import styles from "./EmergencyOverhaul.module.css";
import { useReadAloud } from "./useReadAloud";

const QR_QUIET = 4;

function buildQrPath(matrix: boolean[][]): string {
  const parts: string[] = [];
  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r];
    for (let c = 0; c < row.length; c++) {
      if (row[c]) parts.push(`M${c + QR_QUIET} ${r + QR_QUIET}h1v1h-1z`);
    }
  }
  return parts.join("");
}

export function CardScreen({
  onClose,
  initialEditing = false,
}: {
  onClose?: () => void;
  initialEditing?: boolean;
}) {
  const t = useT();
  const { active } = useProfiles();
  const session = useSession();
  if (!active || session.profileId !== active.id) {
    return (
      <div className="emergency-screen">
        {onClose && (
          <div className={`no-print ${styles.topHeader}`}>
            <h2 className={`section-heading ${styles.topTitle}`}>{t("visit.emergency.heading")}</h2>
            <button type="button" className="icon-button" aria-label={t("visit.emergency.close")} onClick={onClose}>
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
        <p className="hint">{t("visit.emergency.chooseProfile")}</p>
        <Link href="/settings" className="button no-print" onClick={onClose}>
          {t("visit.emergency.openSettings")}
        </Link>
      </div>
    );
  }

  return (
    <CardScreenContent
      key={`${session.id}:${active.locale}:${active.emergencyCard?.reviewedAt ?? "none"}`}
      profile={active}
      onClose={onClose}
      initialEditing={initialEditing}
    />
  );
}

function CardScreenContent({
  profile,
  onClose,
  initialEditing,
}: {
  profile: Profile;
  onClose?: () => void;
  initialEditing: boolean;
}) {
  const t = useT();
  const { plans } = useProfiles();
  const session = useSession();
  const readAloud = useReadAloud();
  const shareMenuRef = useRef<HTMLDetailsElement>(null);

  const [medicines, setMedicines] = useState<MedicationPlan[] | null>(null);
  const [medicinesFailed, setMedicinesFailed] = useState(false);
  const [editing, setEditing] = useState(initialEditing);
  const [localeOverride, setLocaleOverride] = useState<LocaleCode | null>(null);
  const [printSize, setPrintSize] = useState<PrintSize>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareStatus, setShareStatus] = useState<MessageKey | "">("");
  const [captionOpen, setCaptionOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!plans) return;
    let live = true;
    void plans.listActive(profile.id).then(
      (rows) => {
        if (live && !session.signal.aborted) setMedicines(rows.filter((row) => row.profileId === profile.id));
      },
      () => {
        if (live && !session.signal.aborted) setMedicinesFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [plans, profile.id, session, editing, reloadKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const clearPrint = () => {
      document.body.classList.remove("printing-emergency-card");
      setPrintSize(null);
    };
    window.addEventListener("afterprint", clearPrint);
    return () => {
      window.removeEventListener("afterprint", clearPrint);
      document.body.classList.remove("printing-emergency-card");
    };
  }, []);

  const saved = profile.emergencyCard;
  const cardLocale = localeOverride ?? saved?.cardLocale ?? profile.locale;
  const cardT = useTFor(cardLocale);
  const rows = useMemo(
    () => (saved ? cardRows(saved, { profile, medicines, now: new Date(), t: cardT }) : []),
    [saved, profile, medicines, cardT],
  );
  const fullText = useMemo(() => cardText(rows), [rows]);
  const englishT = useTFor("en-IN");
  const qrFit = useMemo(() => {
    const englishRows = saved && cardLocale !== "en-IN" ? cardRows(saved, { profile, medicines, now: new Date(), t: englishT }) : null;
    return fitQrText(qrCardText(rows, englishRows));
  }, [rows, saved, cardLocale, profile, medicines, englishT]);
  const qrMatrix = useMemo(() => (qrFit.text ? emergencyQrMatrix(qrFit.text) : []), [qrFit.text]);
  const qrPath = useMemo(() => buildQrPath(qrMatrix), [qrMatrix]);
  const qrSize = qrMatrix.length + QR_QUIET * 2;
  const cardTitle = cardT("visit.emergency.heading");
  const cardNotice = cardT("visit.emergency.doesNotCall");

  const wantsMedicines = !!saved?.medicationIds.length;
  const medicineNote =
    wantsMedicines && medicinesFailed ? (
      <p role="status" className={`no-print ${styles.statusNote}`}>
        {t("visit.emergency.medicinesFailed")}{" "}
        <button
          type="button"
          className="button button-small"
          onClick={() => {
            setMedicinesFailed(false);
            setReloadKey((key) => key + 1);
          }}
        >
          {t("visit.emergency.retry")}
        </button>
      </p>
    ) : wantsMedicines && medicines === null ? (
      <p role="status" className={`no-print ${styles.statusNote}`}>
        {t("visit.emergency.loadingMedicines")}
      </p>
    ) : null;

  const startPrint = (size: Exclude<PrintSize, null>) => {
    if (typeof window === "undefined") return;
    if (shareMenuRef.current) shareMenuRef.current.open = false;
    flushSync(() => setPrintSize(size));
    document.body.classList.add("printing-emergency-card");
    window.print();
  };

  const handleShare = async (kind: "image" | "pdf" | "text") => {
    if (shareBusy || !rows.length) return;
    if (shareMenuRef.current) shareMenuRef.current.open = false;
    setShareBusy(true);
    setShareStatus("");
    try {
      const blob =
        kind === "image"
          ? await renderCardImage(rows, cardLocale, cardTitle, cardNotice)
          : kind === "pdf"
            ? await renderCardPdf(rows, cardLocale, cardTitle, cardNotice)
            : undefined;
      if (session.signal.aborted) return;
      const result = await shareCard(kind, {
        title: cardTitle,
        text: fullText,
        blob,
        filename: kind === "pdf" ? "emergency-card.pdf" : kind === "image" ? "emergency-card.png" : "emergency-card.txt",
      });
      if (session.signal.aborted) return;
      if (result === "shared") setShareStatus("visit.emergency.shared");
      else if (result === "downloaded") setShareStatus("visit.emergency.downloaded");
      else if (result === "copied") setShareStatus("visit.emergency.copied");
    } catch {
      if (!session.signal.aborted) setShareStatus("visit.emergency.shareError");
    } finally {
      if (!session.signal.aborted) setShareBusy(false);
    }
  };

  if (editing) {
    return (
      <div className="emergency-screen">
        {onClose && (
          <div className={styles.topHeader}>
            <h2 className={`section-heading ${styles.topTitle}`}>{t("visit.emergency.heading")}</h2>
            <button type="button" className="icon-button" aria-label={t("visit.emergency.close")} onClick={onClose}>
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
        <CardEditor profile={profile} medicines={medicines} onClose={() => setEditing(false)} />
      </div>
    );
  }

  return (
    <div className="emergency-screen">
      {onClose && (
        <div className={`no-print ${styles.topHeader}`}>
          <h2 className={`section-heading ${styles.topTitle}`}>{t("visit.emergency.heading")}</h2>
          <button type="button" className="icon-button" aria-label={t("visit.emergency.close")} onClick={onClose}>
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* One slim row so the card itself is the first thing on screen. */}
      <div className={`emergency-urgent-bar no-print ${styles.toolbar}`}>
        <div className={styles.urgentActions} role="group" aria-describedby="emergency-no-call">
          <span id="emergency-no-call" className="visually-hidden">{t("visit.emergency.doesNotCall")}</span>
          <a href="tel:112" className={`button button-danger ${styles.urgentBtn}`}>
            <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
            {t("visit.emergency.call112")}
          </a>
          <a href="tel:108" className={`button ${styles.urgentBtn}`}>
            <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
            {t("visit.emergency.call108")}
          </a>
        </div>
        {rows.length > 0 && (
          <div className={styles.topActions}>
            <label className={styles.localePill}>
              <Languages size={16} strokeWidth={1.75} aria-hidden="true" />
              <span className="visually-hidden">{t("visit.emergency.cardLanguage")}</span>
              <select
                id="emergency-view-locale"
                className={`select ${styles.localeSelect}`}
                value={cardLocale}
                onChange={(event) => setLocaleOverride(event.target.value as LocaleCode)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} lang={l.lang}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className={`button button-small ${styles.editBtn}`} onClick={() => setEditing(true)}>
              <Pencil size={16} strokeWidth={1.75} aria-hidden="true" />
              {t("visit.emergency.editShort")}
            </button>
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className={styles.emptyCard}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <HeartPulse size={20} strokeWidth={1.75} />
          </span>
          <h3 className={styles.emptyTitle}>{t("visit.emergency.chooseDetails")}</h3>
          <p className={styles.emptyBody}>{t("visit.emergency.emptyHint")}</p>
          <button type="button" className="button button-primary" onClick={() => setEditing(true)}>
            {saved ? t("visit.emergency.edit") : t("visit.emergency.setup")}
          </button>
          {medicineNote}
        </div>
      ) : (
        <div
          className={`emergency-card-layout ${styles.screenGrid} ${printSize === "a6" ? "print-a6" : printSize === "wallet" ? "print-wallet" : ""}`.trim()}
        >
          <div className={styles.mainColumn}>
            <CardView
              rows={rows}
              cardLocale={cardLocale}
              title={cardTitle}
              subtitle={cardT("visit.emergency.medicalId")}
              notice={printSize ? cardNotice : undefined}
              printSize={printSize}
              onReadRow={(row) => {
                const spoken = cardRowForSpeech(row, cardLocale);
                readAloud.play(`${spoken.label}. ${spoken.value}`, cardLocale);
              }}
              readBusy={readAloud.busy}
            />
            {medicineNote}
            {saved && (
              <p className="row-meta no-print">
                {t("visit.emergency.reviewed", { date: fmtDateLong(localDateIn(saved.reviewedAt, profile.timezone)) })}
              </p>
            )}
          </div>

          <div className={styles.sideColumn}>
            {qrMatrix.length > 0 && (
              <div className={`emergency-qr-block ${styles.qrCard}`}>
                <h3 className={`field-label ${styles.qrHeading}`}>{t("visit.emergency.qrHeading")}</h3>
                <svg
                  role="img"
                  aria-label={t("visit.emergency.qrAria")}
                  viewBox={`0 0 ${qrSize} ${qrSize}`}
                  shapeRendering="crispEdges"
                  className={`emergency-qr-svg ${styles.qrSvg}`}
                >
                  <rect width={qrSize} height={qrSize} fill="#ffffff" />
                  <path d={qrPath} fill="#000000" />
                </svg>
                {qrFit.shown < qrFit.total && (
                  <p className="hint" role="status">
                    {t("visit.emergency.qrTruncated", { shown: qrFit.shown, total: qrFit.total })}
                  </p>
                )}
              </div>
            )}

            <div className={`no-print ${styles.actionDock}`}>
              <div className={styles.dockPrimaryRow}>
                <details ref={shareMenuRef} className={styles.shareMenu}>
                  <summary className={`button button-primary ${styles.shareSummary}`}>
                    <span className={styles.shareSummaryLabel}>
                      <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />
                      {t("visit.emergency.shareAndPrint")}
                    </span>
                    <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className={styles.shareChevron} />
                  </summary>
                  <div className={styles.shareMenuList}>
                    <button
                      type="button"
                      className={`button ${styles.shareMenuItem}`}
                      disabled={!rows.length || shareBusy}
                      onClick={() => void handleShare("image")}
                    >
                      <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("visit.emergency.shareImage")}
                    </button>
                    <button
                      type="button"
                      className={`button ${styles.shareMenuItem}`}
                      disabled={!rows.length || shareBusy}
                      onClick={() => void handleShare("pdf")}
                    >
                      <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("visit.emergency.sharePdf")}
                    </button>
                    <button
                      type="button"
                      className={`button ${styles.shareMenuItem}`}
                      disabled={!rows.length || shareBusy}
                      onClick={() => void handleShare("text")}
                    >
                      <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("visit.emergency.shareText")}
                    </button>
                    <hr className={styles.shareDivider} />
                    <button
                      type="button"
                      className={`button ${styles.shareMenuItem}`}
                      disabled={!rows.length}
                      onClick={() => startPrint("a6")}
                    >
                      <Printer size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("visit.emergency.printA6")}
                    </button>
                    <button
                      type="button"
                      className={`button ${styles.shareMenuItem}`}
                      disabled={!rows.length}
                      onClick={() => startPrint("wallet")}
                    >
                      <Printer size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("visit.emergency.printWallet")}
                    </button>
                  </div>
                </details>

                <button
                  type="button"
                  className={`button ${styles.readAloudBtn}`}
                  disabled={!rows.length || readAloud.busy}
                  onClick={() => readAloud.play(cardText(rows.map((row) => cardRowForSpeech(row, cardLocale))), cardLocale)}
                >
                  <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
                  {t("visit.emergency.readCardAloud")}
                </button>
              </div>

              {(readAloud.state === "blocked" ||
                readAloud.deviceSpeech ||
                readAloud.state === "playing" ||
                readAloud.state === "loading") && (
                <div className="actions">
                  {readAloud.state === "blocked" && (
                    <button type="button" className="button button-small" onClick={readAloud.resume}>
                      {t("visit.emergency.playAudio")}
                    </button>
                  )}
                  {(readAloud.deviceSpeech || readAloud.state === "playing" || readAloud.state === "loading") && (
                    <button type="button" className="button button-small" onClick={readAloud.stop}>
                      {t("visit.emergency.stopAudio")}
                    </button>
                  )}
                </div>
              )}

              {readAloud.state === "error" && (
                <p role="status" className={styles.statusNote}>
                  {t("visit.emergency.audioUnavailable")}
                </p>
              )}

              {shareStatus && (
                <p role="status" className={`hint ${styles.statusNote}`}>
                  {t(shareStatus)}
                </p>
              )}

              <details
                className={styles.captionDetails}
                open={captionOpen || readAloud.deviceSpeech || readAloud.state !== "idle"}
                onToggle={(event) => setCaptionOpen(event.currentTarget.open)}
              >
                <summary className={`field-label ${styles.captionSummary}`}>{t("visit.emergency.captionLabel")}</summary>
                <p className="emergency-caption" lang={cardLocale}>
                  {readAloud.speakingText ?? (fullText || t("visit.emergency.chooseDetails"))}
                </p>
              </details>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
