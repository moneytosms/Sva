"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { RecordMeasurement } from "@/components/RecordMeasurement";
import { RecordSymptom } from "@/components/RecordSymptom";
import type { AyuTask } from "@/lib/ayu/tasks";
import type { SelfReportDraft } from "@/lib/ayu/tasks/selfReport";
import { useT } from "@/lib/i18n/context";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import { resolveReport } from "@/lib/plan/report";

type Dose = Extract<SelfReportDraft, { kind: "dose" }>;
type Option = { id: string; label: string };

export function SelfReportTask({ task, onDone }: { task: Extract<AyuTask, { kind: "selfReport" }>; onDone: () => void }) {
  const current = useSession();
  const [s] = useState(current);
  const { active } = useProfiles();
  const t = useT();
  const { draft } = task;
  if (current.id !== s.id || active?.id !== s.profileId || !active) return null;
  return <div className="stack">
    <h3>{t("ayuSelfReport.title")}</h3>
    <p>{active.displayName} · {t("ayuSelfReport.label")}</p>
    {draft.kind === "symptom" ? <RecordSymptom embeddedFormOnly initialText={draft.text} onDone={onDone} />
      : draft.kind === "reading" ? <RecordMeasurement embeddedFormOnly initialValue={draft.value} initialUnit={draft.unit} onDone={onDone} />
      : <DoseReport draft={draft} onDone={onDone} />}
    {draft.kind !== "dose" && <button type="button" className="button" onClick={onDone}>{t("today.dose.cancel")}</button>}
  </div>;
}

function DoseReport({ draft, onDone }: { draft: Dose; onDone: () => void }) {
  const { session, active, plans, doses } = useProfiles();
  const s = useSession();
  const t = useT();
  const [options, setOptions] = useState<Option[]>();
  const [selected, select] = useState<Option>();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (!active || active.id !== s.profileId || !plans || !doses) return;
    let live = true;
    session.guard(s, Promise.all([
      plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id),
    ])).then(([p, reports, prefs, snoozes]) => {
      if (!live || !session.isCurrent(s)) return;
      const today = todaysOccurrences(p, reports, prefs, new Date(), active.timezone, snoozes);
      const match = resolveReport(today, p, { medicine: draft.medicine ?? undefined, slot: draft.slot ?? undefined });
      const rows = match.kind === "one" ? [match.occurrence] : match.kind === "many" ? match.options : [];
      const choices = rows.map(o => {
        const plan = p.find(row => row.id === o.planId)!;
        const slot = o.medicalTime ?? fmtMeal(o.mealTiming, t) ?? o.slot;
        return { id: o.id, label: [plan.nameRaw, fmtQty(plan.strength), fmtQty(plan.dose), slot, o.date].filter(Boolean).join(" · ") };
      });
      setOptions(choices);
      if (choices.length === 1) select(choices[0]);
    }).catch(() => {
      if (live && session.isCurrent(s)) setMessage(t("ayuSelfReport.readError"));
    });
    return () => { live = false; };
  }, [active, plans, doses, session, s, draft, t]);
  const save = async (status: Dose["outcome"]) => {
    if (lock.current || !selected || !doses || !session.isCurrent(s)) return;
    lock.current = true;
    setSaving(true);
    try {
      const result = await session.commit(s, profileId => doses.report({
        activeProfileId: profileId, occurrenceId: selected.id, status, now: new Date(),
      }));
      const word = t(result.report.status === "taken" ? "today.dose.statusTaken" : "today.dose.statusSkipped");
      setMessage(t(result.created ? "today.dose.saved" : "ayuSelfReport.already", { status: word }));
    } catch {
      if (session.isCurrent(s)) setMessage(t("today.dose.saveReportError"));
    } finally {
      if (session.isCurrent(s)) setSaving(false);
    }
  };
  return <>
    {message ? <p role="status">{message}</p> : !options ? <p>{t("visit.prep.loading")}</p>
      : !options.length ? <p>{t("ayuSelfReport.none")}</p> : !selected ? <>
        <p>{t("ayuSelfReport.which")}</p>
        {options.map(option => <button type="button" className="button" key={option.id} onClick={() => select(option)}>{option.label}</button>)}
      </> : <>
        <strong>{selected.label}</strong>
        <p>{t(draft.outcome === "taken" ? "ayuSelfReport.took" : "ayuSelfReport.skipped")}</p>
        <button type="button" className="button" disabled={saving} onClick={() => save("taken")}>{t("today.dose.took")}</button>
        <button type="button" className="button" disabled={saving} onClick={() => save("skipped")}>{t("today.dose.skippedIt")}</button>
      </>}
    <button type="button" className="button" disabled={saving} onClick={onDone}>
      {t(message || options?.length === 0 ? "today.sheet.close" : "today.dose.cancel")}
    </button>
  </>;
}
