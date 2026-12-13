"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AyuAvatar } from "@/components/ayu/AyuAvatar";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import type { MedicationPlan } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import { formatTime } from "@/lib/i18n/t";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { type Occurrence, todaysOccurrences } from "@/lib/plan/occurrences";
import { snoozeChoices, snoozeEnd } from "@/lib/plan/snooze";
import { playCachedReminder, stopCachedReminder } from "@/lib/plan/testReminder";
import { StaleSessionError } from "@/lib/session/session";
import styles from "./AyuCall.module.css";

type Reminder = { occurrence: Occurrence; plan: MedicationPlan };

export function AyuCall() {
  const { active, plans, doses, session: manager, status } = useProfiles();
  const session = useSession();
  const t = useT();
  const id = useSearchParams().get("occ");
  const [data, setData] = useState<{ sessionId: string; reminder: Reminder | null } | null>(null);
  const [phase, setPhase] = useState<"ringing" | "answered" | "taken" | "snoozed" | "declined">("ringing");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id || !active || !plans || !doses) return;
    let live = true;
    const work = Promise.all([plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id)]).then(([p, reports, prefs, snoozes]) => {
      const occurrence = todaysOccurrences(p, reports, prefs, new Date(), active.timezone, snoozes).find((o) => o.id === id);
      const plan = occurrence && p.find((x) => x.id === occurrence.planId);
      return occurrence && plan && occurrence.state !== "taken" && occurrence.state !== "skipped" ? { occurrence, plan } : null;
    });
    void manager.guard(session, work).then((reminder) => { if (live) setData({ sessionId: session.id, reminder }); }, () => { if (live && manager.isCurrent(session)) setData({ sessionId: session.id, reminder: null }); });
    return () => { live = false; };
  }, [id, active, plans, doses, manager, session]);

  useEffect(() => () => stopCachedReminder(), [session.id]);

  const reminder = data?.sessionId === session.id ? data.reminder : null;
  useEffect(() => {
    if (!reminder || phase !== "ringing") return;
    const audio = new Audio("/sounds/ayu-ring.wav");
    audio.loop = true;
    void audio.play().catch(() => undefined);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate?.([400, 300, 400]);
    return () => { audio.pause(); navigator.vibrate?.(0); };
  }, [reminder, phase]);

  const finish = async (action: "taken" | "snooze") => {
    if (!reminder || !doses || !active || busy) return;
    const now = new Date();
    if (action === "snooze" && !snoozeChoices(now, active.timezone).includes(15)) { setError(true); return; }
    stopCachedReminder();
    setBusy(true);
    try {
      await manager.commit(session, async (pid) => {
        if (action === "taken") await doses.report({ activeProfileId: pid, occurrenceId: reminder.occurrence.id, status: "taken", now });
        else await doses.snooze({ activeProfileId: pid, occurrenceId: reminder.occurrence.id, minutes: 15, until: snoozeEnd(now, 15), previewedAt: now, now });
      });
      setPhase(action === "taken" ? "taken" : "snoozed");
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setError(true);
    } finally { if (manager.isCurrent(session)) setBusy(false); }
  };
  const loading = status === "loading" || (id && active && (!data || data.sessionId !== session.id));
  const medicine = reminder && [reminder.plan.nameRaw, fmtQty(reminder.plan.strength), fmtMeal(reminder.plan.mealTiming, t)].filter(Boolean).join(", ");
  const line = medicine && active ? t("call.line", { medicine, time: formatTime(new Date(), active.locale, active.timezone) }) : "";
  return <section className={styles.call}>
    <AyuAvatar state={phase === "ringing" ? "idle" : "speaking"} size={160} />
    {loading ? <p role="status">{t("call.loading")}</p> : !reminder ? <><p>{t("call.unavailable")}</p><Link href="/">{t("call.back")}</Link></> : <>
      <p>{t("call.profile", { name: active?.displayName ?? "" })}</p>
      {phase === "ringing" ? <><h1>{t("call.calling")}</h1><button className="button button-primary" onClick={() => { setPhase("answered"); void playCachedReminder(reminder.occurrence.id, line, session.signal); }}>{t("call.answer")}</button><button className="button" onClick={() => { stopCachedReminder(); setPhase("declined"); }}>{t("call.decline")}</button></> : phase === "answered" ? <>
        <h1 className={styles.caption}>{line}</h1>
        <button className="button button-primary" disabled={busy} onClick={() => void finish("taken")}>{t("call.taken")}</button>
        <button className="button" disabled={busy} onClick={() => void finish("snooze")}>{t("call.snooze")}</button>
        <button className="button" onClick={() => { stopCachedReminder(); setPhase("declined"); }}>{t("call.decline")}</button>
        {error && <p role="alert">{t("call.error")}</p>}
      </> : <><p>{phase === "declined" ? t("call.notReported") : phase === "taken" ? t("reminders.sheet.saved") : t("call.snooze")}</p><Link href="/">{t("call.back")}</Link></>}
    </>}
  </section>;
}
