"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import type { AyuTask } from "@/lib/ayu/tasks";
import { SnoozeRejected, type SnoozeMinutes } from "@/lib/db/snoozes";
import { useT } from "@/lib/i18n/context";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { localTimeIn, todaysOccurrences, type Occurrence } from "@/lib/plan/occurrences";
import { resolveSnooze, snoozeChoices, snoozeEnd } from "@/lib/plan/snooze";
import { reminderScheduler } from "@/lib/platform/reminders";

const labels = { 15: "today.dose.snooze15", 30: "today.dose.snooze30", 60: "today.dose.snooze60" } as const;
type Option = { occurrence: Occurrence; name: string };
type Preview = { minutes: SnoozeMinutes; previewedAt: Date };

export function SnoozeTask({ task, onDone }: { task: Extract<AyuTask, { kind: "snooze" }>; onDone: () => void }) {
  const t = useT();
  const { active, plans, doses, session } = useProfiles();
  const current = useSession();
  const [s] = useState(current);
  const [options, setOptions] = useState<Option[]>();
  const [choice, choose] = useState<Option>();
  const [preview, setPreview] = useState<Preview>();
  const [message, setMessage] = useState("");
  const locked = useRef(false);
  const [saving, setSaving] = useState(false);
  const { medicine, minutes } = task.request;

  useEffect(() => {
    if (!active || !plans || !doses || active.id !== s.profileId || !session.isCurrent(s)) return;
    let live = true;
    session.guard(s, Promise.all([
      plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id),
    ])).then(([p, reports, prefs, snoozes]) => {
      if (!live || !session.isCurrent(s)) return;
      const now = new Date();
      const occurrences = todaysOccurrences(p, reports, prefs, now, active.timezone, snoozes);
      const match = resolveSnooze(occurrences, p, { medicine: medicine ?? undefined });
      const found = match.kind === "one" ? [match.occurrence] : match.kind === "many" ? match.options : [];
      const items = found.map(occurrence => {
        const plan = p.find(row => row.id === occurrence.planId)!;
        return { occurrence, name: [plan.nameRaw, fmtQty(plan.strength), fmtQty(plan.dose)].filter(Boolean).join(" · ") };
      });
      setOptions(items);
      if (items.length === 1) {
        choose(items[0]);
        if (minutes && snoozeChoices(now, active.timezone).includes(minutes)) setPreview({ minutes, previewedAt: now });
      }
    }).catch(() => {
      if (live && session.isCurrent(s)) setMessage(t("ayuSnooze.readError"));
    });
    return () => { live = false; };
  }, [active, doses, plans, session, s, medicine, minutes, t]);

  if (!active || !doses || active.id !== s.profileId || current.id !== s.id) return null;
  const tz = active.timezone;
  const clock = (iso: string) => localTimeIn(new Date(iso), tz);
  const timing = (o: Occurrence) => o.medicalTime ? t("today.dose.atMedical", { time: o.medicalTime }) : fmtMeal(o.mealTiming, t);
  const choices = snoozeChoices(new Date(), tz);
  const until = preview && snoozeEnd(preview.previewedAt, preview.minutes);
  const save = async () => {
    if (locked.current || !choice || !preview || !until || !session.isCurrent(s)) return;
    locked.current = true;
    setSaving(true);
    try {
      const result = await session.commit(s, profileId => doses.snooze({
        activeProfileId: profileId, occurrenceId: choice.occurrence.id, ...preview, until, now: new Date(),
      }));
      const time = clock(result.snooze.until);
      if (!result.created) {
        setMessage(t("today.dose.alreadySnoozed", { time }));
        return;
      }
      // The app's onCommit listener resyncs reminders. Never request permissions here.
      try {
        const permissions = await reminderScheduler().permissions();
        if (session.isCurrent(s)) setMessage(permissions.notifications === "granted" ? t("ayuSnooze.set", { time }) : t("ayuSnooze.off"));
      } catch {
        if (session.isCurrent(s)) setMessage(t("ayuSnooze.unknown"));
      }
    } catch (error) {
      if (!session.isCurrent(s)) return;
      const reason = error instanceof SnoozeRejected ? error.reason : null;
      if (reason === "preview expired" || reason === "snooze time does not match the preview") {
        setMessage(t("today.dose.snoozeOutOfDate"));
      } else if (reason === "snooze ends after midnight") {
        setMessage(t("today.dose.snoozeMidnight"));
      } else if (reason === "dose is already reported") {
        setMessage(t("today.dose.alreadyReported"));
      } else {
        setMessage(t(reason ? "today.dose.notScheduled" : "today.dose.snoozeSaveError"));
      }
    } finally {
      if (session.isCurrent(s)) setSaving(false);
    }
  };
  return (
    <div className="stack">
      <h3>{t("ayuSnooze.title")}</h3>
      {message ? <p role="status">{message}</p> : !options ? <p role="status">{t("visit.prep.loading")}</p>
        : !options.length ? <p>{t("ayuSnooze.none")}</p> : !choice ? <>
          <p>{t("ayuSnooze.which")}</p>
          {options.map(item => <button type="button" className="button" key={item.occurrence.id} onClick={() => {
            choose(item);
            const now = new Date();
            if (minutes && snoozeChoices(now, tz).includes(minutes)) setPreview({ minutes, previewedAt: now });
          }}>{item.name} · {timing(item.occurrence)}</button>)}
        </> : <>
          <strong>{choice.name}</strong>
          <p>{t("today.dose.timingStays", { when: timing(choice.occurrence) ?? "" })}</p>
          {!choices.length ? <p>{t("today.dose.noSnooze")}</p> : <fieldset disabled={saving}>
            <legend>{t("today.dose.remindAgain")}</legend>
            <div className="chip-row">
              {choices.map(m => <label className="chip" key={m}>
                <input type="radio" name="ayu-snooze" checked={preview?.minutes === m}
                  onChange={() => setPreview({ minutes: m, previewedAt: new Date() })} />
                {t(labels[m])}
              </label>)}
            </div>
          </fieldset>}
          {until && <p role="status">{t("ayuSnooze.time", { time: clock(until) })}</p>}
          <button type="button" className="button button-primary" disabled={saving || !until} onClick={save}>
            {t("today.dose.saveSnooze")}
          </button>
        </>}
      <button type="button" className="button" disabled={saving} onClick={onDone}>
        {t(message || options?.length === 0 ? "today.sheet.close" : "today.dose.cancel")}
      </button>
    </div>
  );
}
