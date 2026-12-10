"use client";

import { AlarmClock, ArrowRight, Check, CircleCheck, CircleSlash, Clock, Mic, Pill } from "lucide-react";
import Link from "next/link";

import { useCallback, useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { ReportRejected } from "@/lib/db/doses";
import type { MedicationPlan } from "@/lib/db/plans";
import { SnoozeRejected, type SnoozeMinutes } from "@/lib/db/snoozes";
import { fmtDateLong } from "@/lib/plan/dates";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { DUE_WINDOW_MIN, type DoseSnooze, type DoseState, earlierVersionReport, localTimeIn, type Occurrence, todaysOccurrences } from "@/lib/plan/occurrences";
import { snoozeChoices, snoozeEnd } from "@/lib/plan/snooze";
import { type Session, StaleSessionError } from "@/lib/session/session";
import { AyuAvatar } from "./ayu/AyuAvatar";
import { IconInput, Sheet, Steps } from "./ui/Sheet";
import { useProfiles } from "./ProfileProvider";

const STATE: Record<DoseState, { label: MessageKey; cls: string }> = {
  upcoming: { label: "today.states.upcoming", cls: "" },
  due: { label: "today.states.due", cls: "state-pending" },
  snoozed: { label: "today.states.snoozed", cls: "" },
  not_reported: { label: "today.states.notReported", cls: "" },
  taken: { label: "today.states.taken", cls: "state-ready" },
  skipped: { label: "today.states.skipped", cls: "" },
};

const PRIORITY: Record<DoseState, number> = { due: 0, snoozed: 1, upcoming: 2, not_reported: 3, taken: 4, skipped: 4 };

const TICK_MS = 30_000;
const SNOOZE_LABEL: Record<SnoozeMinutes, MessageKey> = { 15: "today.snooze.m15", 30: "today.snooze.m30", 60: "today.snooze.h1" };

// Recomputes on open, when the page returns to the foreground, and every 30 s
// while visible. Nothing runs while the app is closed (SPEC ADR-007).
function useForegroundClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && setNow(new Date());
    const id = window.setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return now;
}

type Data = { profileId: string; plans: MedicationPlan[]; reports: Awaited<ReturnType<NonNullable<ReturnType<typeof useProfiles>["doses"]>["reports"]>>; prefs: Record<string, string>; snoozes: DoseSnooze[] };

export function TodayDoses() {
  const { active, plans, doses, session: manager } = useProfiles();
  const { t } = useI18n();
  const now = useForegroundClock();
  const [data, setData] = useState<Data | null>(null);
  const [editing, setEditing] = useState<{ key: string; time: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Inline report preview for one occurrence; nothing is written until "Save report".
  // Each preview keeps the session it was opened in and saves only for that session's profile.
  const [reporting, setReporting] = useState<{ id: string; status: "taken" | "skipped" | null; review: boolean; s: Session } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Inline snooze preview for one occurrence; the choice fixes `previewedAt`, nothing is written until "Save snooze".
  const [snoozing, setSnoozing] = useState<{ id: string; minutes: SnoozeMinutes | null; previewedAt: Date | null; s: Session } | null>(null);
  // A profile switch closes any open preview or editor so it cannot reappear for another profile.
  const [shownFor, setShownFor] = useState(active?.id);
  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setReporting(null);
    setSnoozing(null);
    setEditing(null);
    setNotice(null);
  }

  const load = useCallback(async () => {
    if (!plans || !doses || !active) return null;
    const [p, r, prefs, snoozes] = await Promise.all([plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id)]);
    return { profileId: active.id, plans: p, reports: r, prefs, snoozes };
  }, [plans, doses, active]);

  // Reload stored data whenever the clock ticks (open, foreground, timer).
  useEffect(() => {
    let live = true;
    load().then((d) => live && d && setData(d), () => live && setError(t("today.doses.readFailed")));
    return () => {
      live = false;
    };
  }, [load, now, t]);

  if (!active || !data || data.profileId !== active.id) return null;
  if (data.plans.length === 0)
    return (
      <div className="empty-state">
        <AyuAvatar state="sleeping" size={88} />
        <span className="row-title">{t("today.empty.title")}</span>
        <span>{t("today.empty.body")}</span>
        <Link href="/consultation" className="button button-primary">
          <Mic size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("today.empty.start")}
        </Link>
      </div>
    );
  const byId = new Map(data.plans.map((p) => [p.id, p]));
  // Display order only: what needs attention now comes first, reported doses last; times keep their own order.
  const occ = todaysOccurrences(data.plans, data.reports, data.prefs, now, active.timezone, data.snoozes)
    .map((o, i) => ({ o, i }))
    .sort((a, b) => PRIORITY[a.o.state] - PRIORITY[b.o.state] || a.i - b.i)
    .map(({ o }) => o);
  const clock = (iso: string) => localTimeIn(new Date(iso), active.timezone);

  const save = async (o: Occurrence, time: string) => {
    if (!doses) return;
    const s = manager.current();
    try {
      await manager.commit(s, (pid) => doses.setReminder(pid, o.planId, o.slot, time));
      setEditing(null);
      setError(null);
      const d = await manager.guard(s, load());
      if (d) setData(d);
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setError(t("today.doses.timeInvalid"));
    }
  };

  const submit = async (o: Occurrence, status: "taken" | "skipped", s: Session) => {
    if (!doses) return;
    setNotice(null);
    try {
      const r = await manager.commit(s, (pid) => doses.report({ activeProfileId: pid, occurrenceId: o.id, status, now: new Date() }));
      setError(null);
      setNotice(
        r.created
          ? status === "taken"
            ? t("today.doses.savedTaken")
            : t("today.doses.savedSkipped")
          : r.report.status === "taken"
            ? t("today.doses.alreadyTaken")
            : t("today.doses.alreadySkipped"),
      );
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      setError(e instanceof ReportRejected ? t("today.doses.notInSchedule") : t("today.doses.reportFailed"));
    }
    setReporting(null);
    const d = await manager.guard(s, load()).catch(() => null);
    if (d) setData(d);
  };

  const saveSnooze = async (o: Occurrence, minutes: SnoozeMinutes, previewedAt: Date, s: Session) => {
    if (!doses) return;
    setNotice(null);
    const until = snoozeEnd(previewedAt, minutes);
    try {
      const r = await manager.commit(s, (pid) => doses.snooze({ activeProfileId: pid, occurrenceId: o.id, minutes, until, previewedAt, now: new Date() }));
      setError(null);
      setNotice(r.created ? t("today.snooze.saved", { time: clock(r.snooze.until) }) : t("today.snooze.already", { time: clock(r.snooze.until) }));
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      const reason = e instanceof SnoozeRejected ? e.reason : null;
      setError(
        reason === "preview expired" || reason === "snooze time does not match the preview"
          ? t("today.snooze.outOfDate")
          : reason === "snooze ends after midnight"
            ? t("today.snooze.beforeMidnight")
            : reason === "dose is already reported"
              ? t("today.snooze.alreadyReported")
              : reason
                ? t("today.doses.notInSchedule")
                : t("today.snooze.failed"),
      );
    }
    setSnoozing(null);
    const d = await manager.guard(s, load()).catch(() => null);
    if (d) setData(d);
  };

  const when = (o: Occurrence) => (o.medicalTime ? t("today.doses.atTime", { time: o.medicalTime }) : (fmtMeal(o.mealTiming, t) ?? ""));

  return (
    <>
      <h3 className="section-heading">{t("today.doses.heading")}</h3>
      {occ.length === 0 ? (
        <p className="empty">{t("today.doses.none")}</p>
      ) : (
        <ul className="rows">
          {occ.map((o) => {
            const p = byId.get(o.planId)!;
            const key = `${o.planId}:${o.slot}`;
            const prior = earlierVersionReport(o, p, data.reports);
            return (
              <li key={o.id} className={`row dose dose-${o.state}`}>
                <span className="row-title dose-title">
                  <span className="dose-icon" aria-hidden="true">
                    <Pill size={18} strokeWidth={1.75} />
                  </span>
                  {p.nameRaw}
                  {p.strength ? ` ${fmtQty(p.strength)}` : ""} · {fmtQty(p.dose)}
                </span>
                <span className={`state ${prior ? "state-off" : STATE[o.state].cls}`}>
                  {prior
                    ? t("today.states.previousVersion")
                    : o.state === "snoozed" && o.snoozedUntil
                      ? t("today.states.snoozedUntil", { time: clock(o.snoozedUntil) })
                      : t(STATE[o.state].label)}
                </span>
                {prior && (
                  <span className="row-meta">{prior.status === "taken" ? t("today.doses.correctedTaken") : t("today.doses.correctedSkipped")}</span>
                )}
                <span className="row-meta">
                  {o.medicalTime
                    ? t("today.doses.atTime", { time: o.medicalTime })
                    : t("today.doses.reminderLine", {
                        meal: fmtMeal(o.mealTiming, t) ?? "",
                        time: o.reminderTime,
                        choice: o.reminderChosen ? t("today.doses.yourChoice") : t("today.doses.defaultChange"),
                      })}
                </span>
                <div className="dose-actions">
                  {o.state !== "taken" && o.state !== "skipped" && (
                    <button
                      type="button"
                      className={o.state === "due" ? "button button-primary button-small" : "button button-glass button-small"}
                      onClick={() => {
                        setNotice(null);
                        setSnoozing(null);
                        setReporting({ id: o.id, status: null, review: false, s: manager.current() });
                      }}
                      aria-label={t("today.doses.reportAria", { name: p.nameRaw, when: when(o) })}
                    >
                      <CircleCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("today.doses.report")}
                    </button>
                  )}
                  {(o.state === "due" || o.state === "upcoming" || o.state === "snoozed") && (
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      onClick={() => {
                        setNotice(null);
                        setReporting(null);
                        setSnoozing({ id: o.id, minutes: null, previewedAt: null, s: manager.current() });
                      }}
                      aria-label={t("today.doses.snoozeAria", { name: p.nameRaw, when: when(o) })}
                    >
                      <AlarmClock size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("today.doses.snooze")}
                    </button>
                  )}
                  {!o.medicalTime && editing?.key !== key && o.state !== "taken" && o.state !== "skipped" && (
                    <button
                      type="button"
                      className="button button-ghost button-small"
                      onClick={() => setEditing({ key, time: o.reminderTime })}
                      aria-label={t("today.doses.reminderTimeAria", { name: p.nameRaw })}
                    >
                      <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
                      {t("today.doses.reminderTime")}
                    </button>
                  )}
                </div>
                {!o.medicalTime && editing?.key === key && (
                  <span className="row-meta inline">
                    <IconInput icon={<Clock size={18} strokeWidth={1.75} />}>
                      <input
                        type="time"
                        className="input"
                        aria-label={t("today.doses.reminderInputAria", { name: p.nameRaw })}
                        value={editing.time}
                        onChange={(e) => setEditing({ key, time: e.target.value })}
                      />
                    </IconInput>
                    <button type="button" className="button button-primary button-small" onClick={() => void save(o, editing.time)}>
                      {t("today.common.save")}
                    </button>
                    <button type="button" className="button button-ghost button-small" onClick={() => setEditing(null)}>
                      {t("today.common.cancel")}
                    </button>
                  </span>
                )}
                {snoozing?.id === o.id && (
                  <Sheet title={t("today.snooze.title")} icon={<AlarmClock size={20} strokeWidth={1.75} />} onClose={() => setSnoozing(null)}>
                    <div className="form" role="group" aria-label={t("today.snooze.groupAria", { name: p.nameRaw })}>
                      <div className="dose-summary">
                        <span className="dose-icon" aria-hidden="true">
                          <Pill size={18} strokeWidth={1.75} />
                        </span>
                        <span>
                          <span className="row-title">
                            {p.nameRaw}
                {p.strength ? ` ${fmtQty(p.strength)}` : ""} · {fmtQty(p.dose)}
                          </span>
                          <span className="row-meta">{t("today.snooze.timingStays", { when: when(o) })}</span>
                        </span>
                      </div>
                      {snoozeChoices(now, active.timezone).length === 0 ? (
                        <p className="hint">{t("today.snooze.noFit")}</p>
                      ) : (
                        <>
                          <p className="step-question">{t("today.snooze.remindIn")}</p>
                          <div className="chip-row" role="radiogroup" aria-label={t("today.snooze.remindIn")}>
                            {snoozeChoices(now, active.timezone).map((m) => (
                              <button
                                key={m}
                                type="button"
                                role="radio"
                                aria-checked={snoozing.minutes === m}
                                className="chip"
                                onClick={() => setSnoozing({ ...snoozing, minutes: m, previewedAt: new Date() })}
                              >
                                {t(SNOOZE_LABEL[m])}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                      {snoozing.minutes && snoozing.previewedAt && (
                        <p className="big-figure" role="status">
                          <span className="figure">{clock(snoozeEnd(snoozing.previewedAt, snoozing.minutes))}</span>
                          <span className="row-meta">{t("today.snooze.newTime")}</span>
                        </p>
                      )}
                      <div className="sheet-actions">
                        <button
                          type="button"
                          className="button button-primary button-large"
                          disabled={!snoozing.minutes || !snoozing.previewedAt}
                          onClick={() => snoozing.minutes && snoozing.previewedAt && void saveSnooze(o, snoozing.minutes, snoozing.previewedAt, snoozing.s)}
                        >
                          <Check size={18} strokeWidth={2} aria-hidden="true" />
                          {t("today.snooze.save")}
                        </button>
                      </div>
                    </div>
                  </Sheet>
                )}
                {reporting?.id === o.id && (
                  <Sheet title={reporting.review ? t("today.sheet.checkSave") : t("today.doses.reportTitle")} icon={<CircleCheck size={20} strokeWidth={1.75} />} onClose={() => setReporting(null)}>
                    <Steps at={reporting.review ? 2 : 1} of={2} />
                    {!reporting.review ? (
                      <div className="form">
                        <div className="dose-summary">
                          <span className="dose-icon" aria-hidden="true">
                            <Pill size={18} strokeWidth={1.75} />
                          </span>
                          <span>
                            <span className="row-title">
                              {p.nameRaw}
                              {p.strength ? ` ${fmtQty(p.strength)}` : ""} · {fmtQty(p.dose)}
                            </span>
                            <span className="row-meta">{when(o)}</span>
                          </span>
                        </div>
                        <p className="step-question">{t("today.doses.whatHappened")}</p>
                        <div className="option-grid option-grid-2" role="radiogroup" aria-label={t("today.doses.choiceAria")}>
                          <button type="button" role="radio" aria-checked={reporting.status === "taken"} className="option-tile" onClick={() => setReporting({ ...reporting, status: "taken" })}>
                            <CircleCheck size={22} strokeWidth={1.75} aria-hidden="true" />
                            <span>{t("today.doses.took")}</span>
                          </button>
                          <button type="button" role="radio" aria-checked={reporting.status === "skipped"} className="option-tile" onClick={() => setReporting({ ...reporting, status: "skipped" })}>
                            <CircleSlash size={22} strokeWidth={1.75} aria-hidden="true" />
                            <span>{t("today.doses.skippedIt")}</span>
                          </button>
                        </div>
                        <div className="sheet-actions">
                          <button type="button" className="button button-primary button-large" disabled={!reporting.status} onClick={() => setReporting({ ...reporting, review: true })}>
                            {t("today.common.next")}
                            <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="form" role="group" aria-label={t("today.doses.reportGroupAria", { name: p.nameRaw })}>
                        <p className="big-figure">
                          <span className="figure">{reporting.status === "taken" ? t("today.doses.takenFigure") : t("today.doses.skippedFigure")}</span>
                          <span className="row-meta">{t("today.common.selfReported")}</span>
                        </p>
                        <dl className="receipt-fields">
                          <div className="receipt-field">
                            <dt>{t("today.receipt.profile")}</dt>
                            <dd>{active.displayName}</dd>
                          </div>
                          <div className="receipt-field">
                            <dt>{t("today.receipt.medicine")}</dt>
                            <dd>
                              {p.nameRaw}
                              {p.strength ? ` ${fmtQty(p.strength)}` : ""} · {fmtQty(p.dose)}
                            </dd>
                          </div>
                          <div className="receipt-field">
                            <dt>{t("today.receipt.time")}</dt>
                            <dd>{when(o)}</dd>
                          </div>
                          <div className="receipt-field">
                            <dt>{t("today.receipt.date")}</dt>
                            <dd>{fmtDateLong(o.date)}</dd>
                          </div>
                        </dl>
                        <div className="sheet-actions sheet-actions-row">
                          <button type="button" className="button button-ghost" onClick={() => setReporting({ ...reporting, review: false })}>
                            {t("today.common.back")}
                          </button>
                          <button
                            type="button"
                            className="button button-primary button-large"
                            onClick={() => reporting.status && void submit(o, reporting.status, reporting.s)}
                          >
                            <Check size={18} strokeWidth={2} aria-hidden="true" />
                            {t("today.doses.saveReport")}
                          </button>
                        </div>
                      </div>
                    )}
                  </Sheet>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p className="hint" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}
      <p className="hint fine-print">{t("today.doses.fineprint", { hours: DUE_WINDOW_MIN / 60 })}</p>
    </>
  );
}
