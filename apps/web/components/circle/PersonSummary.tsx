"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { CirclePerson } from "@sva/contracts";
import type { z } from "zod";
import { PageHeader } from "@/components/shell/AppShell";
import type { AccountErrorCode } from "@/lib/account/client";
import { fetchPersonSummary } from "@/lib/account/circleView";
import { pillModel } from "@/lib/circle/pill";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDate, formatDateTime, formatTime } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import styles from "./Circle.module.css";

type Person = z.infer<typeof CirclePerson>;
type Loaded = { id: string; person: Person; now: Date } | { id: string; error: AccountErrorCode };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Codes that mean "you cannot see this person any more", not "something broke".
const NO_ACCESS: ReadonlySet<AccountErrorCode> = new Set(["NOT_FOUND", "LINK_REVOKED", "FORBIDDEN", "UNAUTHENTICATED"]);

// Slot times and follow-up times are wall-clock values in the patient's zone. Formatting them in
// UTC keeps the clock digits exactly as published; the date is an offset-free calendar day.
function clock(hhmm: string, locale: LocaleCode): string {
  const [h, m] = hhmm.split(":").map(Number);
  return formatTime(new Date(Date.UTC(2000, 0, 1, h, m)), locale, "UTC");
}

function calendarDay(day: string, locale: LocaleCode): string {
  return formatDate(new Date(`${day}T12:00:00Z`), locale, "UTC", { dateStyle: "medium" });
}

const DOSE_STATE_CLASS = {
  taken: "state state-ready",
  skipped: "state",
  not_reported: "state state-off",
  due: "state state-pending",
  upcoming: "state",
} as const;

const DOSE_KEY = {
  taken: "today.dose.stateTaken",
  skipped: "today.dose.stateSkipped",
  not_reported: "today.dose.stateNotReported",
  due: "today.dose.stateDue",
  upcoming: "today.dose.stateUpcoming",
} as const;

export function PersonHeader() {
  const t = useT();
  return <PageHeader title={t("circleView.pageTitle")} />;
}

const POLL_MS = 60 * 1000;

export function PersonSummary() {
  const t = useT();
  const locale = useLocale();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const valid = UUID_RE.test(id);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  // Refreshes like the Today card (focus and every minute while visible), so a summary the owner
  // publishes after this page opened shows up without a reload.
  useEffect(() => {
    if (!valid) return;
    let controller: AbortController | null = null;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      void fetchPersonSummary(id, current.signal)
        .then((result) => {
          if (current.signal.aborted) return;
          setLoaded(result.ok ? { id, person: result.data, now: new Date() } : { id, error: result.code });
        })
        .catch(() => {
          if (current.signal.aborted) return;
          setLoaded({ id, error: "NETWORK" });
        });
    };
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      controller?.abort();
    };
  }, [id, valid]);

  if (!valid) return <NoAccess />;

  const current = loaded !== null && loaded.id === id ? loaded : null;
  if (current === null) return <p className="hint">{t("circleView.loading")}</p>;
  if ("error" in current) {
    return NO_ACCESS.has(current.error) ? <NoAccess /> : <p className="hint">{t("circleView.loadError")}</p>;
  }

  const { person, now } = current;
  const model = pillModel(person, now, locale);
  const summary = person.summary;
  const showAdherence = person.scopes.includes("view_adherence");
  const showSummaryScope = person.scopes.includes("view_summary");

  const overviewCard = (
    <section className="card glass" aria-labelledby="person-name">
      <h2 id="person-name" className="section-heading">
        {person.displayName}
      </h2>
      <p className="hint">{model.ageText}</p>
      {model.staleText !== null && (
        <p role="status">
          <span className="state state-pending">{model.staleText}</span>
        </p>
      )}
      {model.dotText !== null && (
        <p>
          <span className={model.dot === "sos" ? "state state-off" : "state state-pending"}>{model.dotText}</span>
        </p>
      )}
      {summary !== null && <p className="hint">{t("circleView.fromPhone", { name: person.displayName })}</p>}
    </section>
  );

  const dosesCard = summary !== null && showAdherence ? (
    <section className="card glass" aria-labelledby="person-doses">
      <h2 id="person-doses" className="section-heading">
        {t("circleView.doses")}
      </h2>
      {summary.doses.length === 0 ? (
        <p className="hint">{t("circleView.noDoses")}</p>
      ) : (
        <ul className="rows">
          {summary.doses.map((dose) => (
            <li key={dose.occurrenceId} className="row">
              <span className="row-title">{dose.medicineLabel}</span>
              <span className={DOSE_STATE_CLASS[dose.status]}>{t(DOSE_KEY[dose.status])}</span>
              <span className="row-meta">{clock(dose.slotTime, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  ) : null;

  const followUpCard = summary !== null && showSummaryScope && summary.nextFollowUp !== null ? (
    <section className="card glass" aria-labelledby="person-followup">
      <h2 id="person-followup" className="section-heading">
        {t("circleView.nextFollowUp")}
      </h2>
      <p>
        {summary.nextFollowUp.time === null
          ? calendarDay(summary.nextFollowUp.date, locale)
          : t("circleView.followUp", {
              date: calendarDay(summary.nextFollowUp.date, locale),
              time: clock(summary.nextFollowUp.time, locale),
            })}
      </p>
      {summary.nextFollowUp.facility !== null && <p className="hint">{summary.nextFollowUp.facility}</p>}
    </section>
  ) : null;

  const readingsCard = summary !== null && showSummaryScope && summary.readings !== null && summary.readings.length > 0 ? (
    <section className="card glass" aria-labelledby="person-readings">
      <h2 id="person-readings" className="section-heading">
        {t("circleView.readings")}
      </h2>
      <ul className="rows">
        {summary.readings.map((reading, index) => (
          <li key={`${reading.metric}-${reading.recordedAt}-${index}`} className="row">
            <span className="row-title">{reading.metric}</span>
            <span className="state">
              {reading.value}
              {reading.unit !== null ? ` ${reading.unit}` : ""}
            </span>
            <span className="row-meta">{formatDateTime(reading.recordedAt, locale, summary.timezone)}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;

  return (
    <>
      <div className="actions back-row">
        <Link className="button button-ghost" href="/">
          <ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("circleView.goToday")}
        </Link>
      </div>
      {/* One column, status first: the freshness line decides how much to trust everything below it. */}
      <div className={styles.stack}>
        {overviewCard}
        {summary === null ? (
          <section className="card glass">
            <p className="hint">{t("circleView.noSummary")}</p>
          </section>
        ) : (
          <>
            {dosesCard}
            {followUpCard}
            {readingsCard}
          </>
        )}
      </div>
    </>
  );
}

function NoAccess() {
  const t = useT();
  return (
    <section className="card glass">
      <p>{t("circleView.noAccess")}</p>
      <Link href="/">{t("circleView.goToday")}</Link>
    </section>
  );
}
