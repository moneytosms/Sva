"use client";

import { Check, Pill } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { Sheet } from "../ui/Sheet";
import type { DoseRepository } from "@/lib/db/doses";
import type { MedicationPlan, PlanRepository } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import { fmtDateLong } from "@/lib/plan/dates";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { localTimeIn, type Occurrence, todaysOccurrences } from "@/lib/plan/occurrences";
import { snoozeChoices, snoozeEnd } from "@/lib/plan/snooze";
import { type DoseAction, reminderScheduler } from "@/lib/platform/reminders";
import { type Session, type SessionManager, StaleSessionError } from "@/lib/session/session";

const SNOOZE_MIN = 15;

export type Resolved =
  | { kind: "other_profile" }
  | { kind: "unavailable" }
  | { kind: "ready"; plan: MedicationPlan; occ: Occurrence; previewedAt: Date; canSnooze: boolean };

// Looks the dose up in the database (never trusts the notification payload) and decides what the
// sheet may offer. Reads only: opening the sheet from a notification writes nothing.
export async function resolveDoseAction(
  a: DoseAction,
  ctx: { active: { id: string; timezone: string }; plans: Pick<PlanRepository, "listActive">; doses: Pick<DoseRepository, "reports" | "reminderPrefs" | "snoozes">; now: Date },
): Promise<Resolved> {
  const { active, plans, doses, now } = ctx;
  if (a.profileId !== active.id) return { kind: "other_profile" };
  const [p, reports, prefs, snoozes] = await Promise.all([plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id)]);
  const occ = todaysOccurrences(p, reports, prefs, now, active.timezone, snoozes).find((o) => o.id === a.occurrenceId);
  const plan = occ && p.find((x) => x.id === occ.planId);
  if (!occ || !plan || occ.state === "taken" || occ.state === "skipped") return { kind: "unavailable" };
  return { kind: "ready", plan, occ, previewedAt: now, canSnooze: snoozeChoices(now, active.timezone).includes(SNOOZE_MIN) };
}

// The only write path: runs after the confirm button, through session.commit for the session the
// sheet was opened in. The repositories re-check today, the active profile and "not reported yet".
export async function confirmDoseAction(
  manager: Pick<SessionManager, "commit">,
  s: Session,
  doses: Pick<DoseRepository, "report" | "snooze">,
  a: DoseAction,
  occ: Occurrence,
  previewedAt: Date,
): Promise<{ kind: "taken"; created: boolean } | { kind: "snooze"; until: string }> {
  if (s.profileId !== a.profileId || occ.id !== a.occurrenceId) throw new StaleSessionError("profile_switch");
  if (a.action === "taken") {
    const r = await manager.commit(s, (pid) => doses.report({ activeProfileId: pid, occurrenceId: occ.id, status: "taken", now: new Date() }));
    return { kind: "taken", created: r.created };
  }
  const until = snoozeEnd(previewedAt, SNOOZE_MIN);
  const r = await manager.commit(s, (pid) => doses.snooze({ activeProfileId: pid, occurrenceId: occ.id, minutes: SNOOZE_MIN, until, previewedAt, now: new Date() }));
  return { kind: "snooze", until: r.snooze.until };
}

// Opens when the user taps Taken or Snooze on a reminder. The tap only opens this sheet; the dose
// is recorded when the confirm button is pressed. Mounted in AppShell so a cold start from a
// notification is not missed: the action is kept until the profile has loaded and the sheet closes.
export function DoseActionSheet() {
  const { active, plans, doses, status, session: manager } = useProfiles();
  const session = useSession();
  const t = useT();
  const [action, setAction] = useState<DoseAction | null>(null);
  const [res, setRes] = useState<{ key: string; value: Resolved } | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => reminderScheduler().onAction((a) => {
    setAction(a);
    setFailed(false);
  }), []);

  const key = action && `${action.occurrenceId}:${action.action}:${session.id}`;
  const other = !!action && !!active && action.profileId !== active.id;
  useEffect(() => {
    if (!action || !key || !active || !plans || !doses || other) return;
    let live = true;
    manager.guard(session, resolveDoseAction(action, { active, plans, doses, now: new Date() })).then(
      (value) => live && setRes({ key, value }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [action, key, active, plans, doses, other, manager, session]);

  if (!action || status === "loading") return null;
  const close = () => {
    setAction(null);
    setRes(null);
    setBusy(false);
  };
  const resolved: Resolved | null = other || (status === "ready" && !active) ? { kind: "other_profile" } : res && res.key === key ? res.value : null;
  const title = action.action === "taken" ? t("reminders.sheet.titleTaken") : t("today.dose.snoozeTitle");

  const confirm = async (r: Extract<Resolved, { kind: "ready" }>) => {
    if (!doses) return;
    setBusy(true);
    try {
      const done = await confirmDoseAction(manager, session, doses, action, r.occ, r.previewedAt);
      toast(done.kind === "taken" ? t("reminders.sheet.saved") : t("reminders.sheet.snoozed", { time: localTimeIn(new Date(done.until), active?.timezone ?? "UTC") }));
      close();
    } catch (e) {
      if (e instanceof StaleSessionError) return close();
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Sheet title={title} icon={<Pill size={20} strokeWidth={1.75} />} onClose={close}>
      <div className="form">
        {!resolved && <p className="hint" role="status">{t("reminders.sheet.loading")}</p>}
        {resolved?.kind === "other_profile" && <p role="status">{t("reminders.sheet.otherProfile")}</p>}
        {resolved?.kind === "unavailable" && <p role="status">{t("reminders.sheet.unavailable")}</p>}
        {resolved?.kind === "ready" && active && (
          <>
            <dl className="receipt-fields">
              <div className="receipt-field">
                <dt>{t("today.dose.dtProfile")}</dt>
                <dd>{active.displayName}</dd>
              </div>
              <div className="receipt-field">
                <dt>{t("today.dose.dtMedicine")}</dt>
                <dd>
                  {resolved.plan.nameRaw}
                  {resolved.plan.strength ? ` ${fmtQty(resolved.plan.strength)}` : ""} · {fmtQty(resolved.plan.dose)}
                </dd>
              </div>
              <div className="receipt-field">
                <dt>{t("today.dose.dtTime")}</dt>
                <dd>{resolved.occ.medicalTime ? t("today.dose.atMedical", { time: resolved.occ.medicalTime }) : fmtMeal(resolved.occ.mealTiming, t)}</dd>
              </div>
              <div className="receipt-field">
                <dt>{t("today.dose.dtDate")}</dt>
                <dd>{fmtDateLong(resolved.occ.date)}</dd>
              </div>
            </dl>
            {action.action === "snooze" && resolved.canSnooze && (
              <p className="row-meta">{t("reminders.sheet.newTime", { time: localTimeIn(new Date(snoozeEnd(resolved.previewedAt, SNOOZE_MIN)), active.timezone) })}</p>
            )}
            {action.action === "snooze" && !resolved.canSnooze && <p className="hint">{t("reminders.sheet.noSnooze")}</p>}
            {failed && <p className="hint" role="alert">{t("reminders.sheet.failed")}</p>}
          </>
        )}
        <div className="sheet-actions sheet-actions-row">
          <button type="button" className="button button-ghost" onClick={close}>
            {resolved?.kind === "ready" ? t("reminders.sheet.cancel") : t("reminders.sheet.close")}
          </button>
          {resolved?.kind === "ready" && (action.action === "taken" || resolved.canSnooze) && (
            <button type="button" className="button button-primary button-large" disabled={busy} onClick={() => void confirm(resolved)}>
              <Check size={18} strokeWidth={2} aria-hidden="true" />
              {action.action === "taken" ? t("reminders.sheet.confirmTaken") : t("reminders.sheet.confirmSnooze")}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
