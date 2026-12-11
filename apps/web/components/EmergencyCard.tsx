"use client";

import { IdCard } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import type { MedicationPlan } from "@/lib/db/plans";
import type { Profile } from "@/lib/db/profiles";
import { cardRows } from "@/lib/emergency/card";
import { useT, useTFor } from "@/lib/i18n/context";
import { fmtDateLong, localDateIn } from "@/lib/plan/dates";
import { CardEditor } from "./emergency/CardEditor";
import { CardView } from "./emergency/CardView";
import styles from "./emergency/EmergencyOverhaul.module.css";
import { useProfiles, useSession } from "./ProfileProvider";

const DynamicCardScreen = dynamic(
  () => import("./emergency/CardScreen").then((mod) => mod.CardScreen),
  { ssr: false },
);

export type EmergencyShortcutVariant = "header" | "inline";

export function EmergencyCardShortcut({ variant = "inline" }: { variant?: EmergencyShortcutVariant } = {}) {
  const session = useSession();
  return <EmergencyCardDialogTrigger key={session.id} variant={variant} />;
}

function EmergencyCardDialogTrigger({ variant }: { variant: EmergencyShortcutVariant }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useReturnFocus(open);

  const close = useCallback(() => {
    setOpen(false);
    if (typeof window !== "undefined" && window.location.hash === "#emergency") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onHashChange = () => {
      if (window.location.hash === "#emergency") setOpen(true);
    };
    const pending = window.location.hash === "#emergency" ? Promise.resolve().then(() => setOpen(true)) : null;
    void pending;
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    dialogRef.current?.querySelector<HTMLElement>("a, button, select, input")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button
        type="button"
        className={
          variant === "header"
            ? `icon-button no-print ${styles.headerShortcut}`
            : "button emergency-shortcut no-print"
        }
        aria-label={variant === "header" ? t("visit.emergency.shortcut") : undefined}
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {variant === "header" ? <IdCard size={22} strokeWidth={1.75} aria-hidden="true" /> : t("visit.emergency.shortcut")}
      </button>
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="emergency-dialog-backdrop"
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <div
              ref={dialogRef}
              className="emergency-dialog glass-strong"
              role="dialog"
              aria-modal="true"
              aria-label={t("visit.emergency.heading")}
            >
              <DynamicCardScreen onClose={close} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

export function EmergencyCard() {
  const t = useT();
  const { active } = useProfiles();
  const session = useSession();
  return (
    <section id="emergency-card" className="card glass" aria-labelledby="emergency-heading">
      <h2 id="emergency-heading" className="section-heading">
        {t("visit.emergency.heading")}
      </h2>
      {active && session.profileId === active.id ? (
        <EmergencyCardContent key={`${session.id}:${active.locale}`} profile={active} />
      ) : (
        <p className="hint">{t("visit.emergency.chooseProfile")}</p>
      )}
    </section>
  );
}

function EmergencyCardContent({ profile }: { profile: Profile }) {
  const t = useT();
  const { plans } = useProfiles();
  const session = useSession();
  const [medicines, setMedicines] = useState<MedicationPlan[] | null>(null);
  const [medicinesFailed, setMedicinesFailed] = useState(false);
  const [editing, setEditing] = useState(false);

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
  }, [plans, profile.id, session, editing]);

  const saved = profile.emergencyCard;
  const cardLocale = saved?.cardLocale ?? profile.locale;
  const cardT = useTFor(cardLocale);
  const rows = useMemo(
    () => (saved ? cardRows(saved, { profile, medicines, now: new Date(), t: cardT }) : []),
    [saved, profile, medicines, cardT],
  );

  if (editing) {
    return <CardEditor profile={profile} medicines={medicines} onClose={() => setEditing(false)} />;
  }

  return (
    <>
      {saved && rows.length > 0 ? (
        <CardView
          rows={rows}
          cardLocale={cardLocale}
          title={cardT("visit.emergency.heading")}
          subtitle={cardT("visit.emergency.medicalId")}
        />
      ) : (
        <div className={styles.emptyCard}>
          <p className={styles.emptyTitle}>{t("visit.emergency.chooseDetails")}</p>
          <p className={styles.emptyBody}>{t("visit.emergency.emptyHint")}</p>
        </div>
      )}
      {medicinesFailed && !!saved?.medicationIds.length && <p role="status">{t("visit.emergency.medicinesFailed")}</p>}
      {saved && (
        <p className="row-meta">
          {t("visit.emergency.reviewed", { date: fmtDateLong(localDateIn(saved.reviewedAt, profile.timezone)) })}
        </p>
      )}
      <div className="actions">
        <button
          type="button"
          className={rows.length === 0 ? "button button-primary" : "button"}
          onClick={() => setEditing(true)}
        >
          {saved ? t("visit.emergency.edit") : t("visit.emergency.setup")}
        </button>
        <Link href="/emergency" className="button">
          {t("visit.emergency.openPage")}
        </Link>
      </div>
    </>
  );
}
