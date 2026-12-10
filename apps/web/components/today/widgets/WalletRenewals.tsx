"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { TYPE_KEY } from "@/components/documents/labels";
import type { StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import { addDays, fmtDate, localDateIn } from "@/lib/plan/dates";
import { StaleSessionError } from "@/lib/session/session";

const MAX_ROWS = 3;
const LOOK_BACK_DAYS = 30;
const LOOK_AHEAD_DAYS = 60;

export function WalletRenewals() {
  const { active, documents, session: manager } = useProfiles();
  const t = useT();
  const [data, setData] = useState<{ profileId: string; docs: StoredDocument[] } | null>(null);

  useEffect(() => {
    if (!documents || !active) return;
    let live = true;
    const profileId = active.id;
    manager
      .guard(manager.current(), documents.list(profileId))
      .then((docs) => {
        if (live) setData({ profileId, docs });
      })
      .catch((e) => {
        // Errors hide the widget; a stale session simply has no result to show.
        if (live && !(e instanceof StaleSessionError)) setData(null);
      });
    return () => {
      live = false;
    };
  }, [documents, active, manager]);

  if (!active || !data || data.profileId !== active.id) return null;

  const today = localDateIn(new Date(), active.timezone);
  const from = addDays(today, -LOOK_BACK_DAYS);
  const to = addDays(today, LOOK_AHEAD_DAYS);
  const rows = data.docs
    .flatMap((d) => (d.validUntil && d.validUntil >= from && d.validUntil <= to ? [{ id: d.id, title: d.facility ? `${t(TYPE_KEY[d.type])} · ${d.facility}` : t(TYPE_KEY[d.type]), date: d.validUntil }] : []))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, MAX_ROWS);
  if (rows.length === 0) return null;

  return (
    <section className="card glass" aria-label={t("today.renewals.title")}>
      <h3 className="section-heading">{t("today.renewals.title")}</h3>
      <ul className="rows">
        {rows.map((r) => (
          <li key={r.id} className="row">
            <span className="row-title">{r.title}</span>
            <span className="row-meta">{r.date >= today ? t("today.renewals.until", { date: fmtDate(r.date) }) : t("today.renewals.ended", { date: fmtDate(r.date) })}</span>
          </li>
        ))}
      </ul>
      <Link href="/documents" className="button button-glass button-small">
        {t("today.renewals.open")}
      </Link>
    </section>
  );
}
