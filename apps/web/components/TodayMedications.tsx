"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MedicationPlan } from "@/lib/db/plans";
import { fmtDate, localDateIn } from "@/lib/plan/dates";
import { fmtDay, fmtFreq, fmtMeal, fmtQty } from "@/lib/plan/format";
import { useT } from "@/lib/i18n/context";
import { useProfiles } from "./ProfileProvider";
import styles from "./medications.module.css";

export function TodayMedications() {
  const { active, plans } = useProfiles();
  const t = useT();
  const [list, setList] = useState<{ profileId: string; items: MedicationPlan[]; error: boolean } | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!plans || !active) return;
    let live = true;
    plans.listActive(active.id).then((items) => live && setList({ profileId: active.id, items, error: false }), () => live && setList({ profileId: active.id, items: [], error: true }));
    return () => {
      live = false;
    };
  }, [plans, active, reload]);

  const mine = list && active && list.profileId === active.id ? list : null;
  if (!mine)
    return <div className={styles.skeleton} role="status" aria-label={t("ux.records2.loading")} />;
  if (mine.error)
    return (
      <div className={styles.empty}>
        <p className="hint" role="alert">{t("ux.records2.loadError")}</p>
        <button type="button" className="button button-primary" onClick={() => { setList(null); setReload((n) => n + 1); }}>
          {t("ux.records2.retry")}
        </button>
      </div>
    );
  const items = mine.items;
  if (items.length === 0)
    return (
      <div className={styles.empty}>
        <p className="empty">{t("today.med.empty")}</p>
        <Link href="/consultation" className="button button-primary">
          {t("today.medicines.fromConsultation")}
        </Link>
      </div>
    );
  return (
    <ul className={styles.grid}>
      {items.map((p) => (
        <li key={p.id} className={styles.card}>
          <div className={styles.top}>
            <span className={styles.name}>
              {p.nameRaw}
              {p.strength ? ` ${fmtQty(p.strength)}` : ""}
            </span>
            <span className={styles.verified}>{t("today.state.verified")}</span>
          </div>
          <ul className={styles.chips}>
            {[fmtQty(p.dose), fmtFreq(p.frequency, t), fmtDay(p.weekday, t), fmtMeal(p.mealTiming, t), ...(p.explicitTimes ?? [])]
              .filter(Boolean)
              .map((c, i) => (
                <li key={i} className={styles.chip}>{c}</li>
              ))}
          </ul>
          {p.candidateVersion > 1 && active && (
            <p className={styles.meta}>
              {t("today.med.corrected", {
                date: fmtDate(localDateIn(p.createdAt, active.timezone)),
                version: p.candidateVersion,
              })}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
