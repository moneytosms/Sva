"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { StoredReport } from "@/lib/db/doses";
import type { MedicationPlan } from "@/lib/db/plans";
import type { RefillRecord } from "@/lib/db/refills";
import { useT } from "@/lib/i18n/context";
import { computeRefillStatus } from "@/lib/plan/refill";
import { StaleSessionError } from "@/lib/session/session";
import { useProfiles } from "@/components/ProfileProvider";

type Data = { profileId: string; plans: MedicationPlan[]; records: RefillRecord[]; reports: StoredReport[] };

const MAX_ROWS = 3;

export function RefillCountdown() {
  const { active, plans, refills, session: manager } = useProfiles();
  const t = useT();
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    if (!plans || !refills || !active) return;
    let live = true;
    const profileId = active.id;
    const s = manager.current();
    manager
      .guard(s, Promise.all([plans.listActive(profileId), refills.list(profileId), refills.listStoredTakenReports(profileId)]))
      .then(([p, records, reports]) => {
        if (live) setData({ profileId, plans: p, records, reports });
      })
      .catch((e) => {
        // Errors hide the widget; a stale session simply has no result to show.
        if (live && !(e instanceof StaleSessionError)) setData(null);
      });
    return () => {
      live = false;
    };
  }, [plans, refills, active, manager]);

  if (!active || !refills || !data || data.profileId !== active.id) return null;

  const rows = data.plans
    .flatMap((plan) => {
      const record = data.records.find((r) => r.candidateId === plan.candidateId) ?? null;
      const status = computeRefillStatus(plan, record, data.reports);
      return status.known && Number.isFinite(status.daysLeft) ? [{ id: plan.candidateId, name: plan.nameRaw, daysLeft: status.daysLeft }] : [];
    })
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, MAX_ROWS);
  if (rows.length === 0) return null;

  return (
    <section className="card glass" aria-label={t("today.refills.title")}>
      <h3 className="section-heading">{t("today.refills.title")}</h3>
      <ul className="rows">
        {rows.map((r) => (
          <li key={r.id} className="row">
            <span className="row-title">{r.name}</span>
            <span className="row-meta">{t("today.refills.days", { count: Math.max(0, Math.floor(r.daysLeft)) })}</span>
          </li>
        ))}
      </ul>
      <Link href="/medicines" className="button button-glass button-small">
        {t("today.refills.open")}
      </Link>
    </section>
  );
}
