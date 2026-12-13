"use client";

import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { loadRecords } from "@/lib/ayu/answer";
import type { AyuTask } from "@/lib/ayu/tasks";
import { activePlanFacts, type PlanFact } from "@/lib/ayu/tasks/plan";
import { useT } from "@/lib/i18n/context";
import { SpeechPlayer, type PlayerState } from "@/lib/voice/player";

export function PlanTask({ onDone }: { task: Extract<AyuTask, { kind: "plan" }>; onDone: () => void }) {
  const t = useT();
  const { active, plans, doses, consultations, session, voiceLocale } = useProfiles();
  const s = useSession();
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ sid: string; attempt: number; facts: PlanFact[] | null }>();
  const [state, setState] = useState<PlayerState>("idle");
  const [player] = useState(() => new SpeechPlayer({
    preferDeviceVoice: true,
    // Never send a plan off device when a local voice is unavailable.
    fetch: async () => { throw new Error("No local voice"); },
    createAudio: () => new Audio(),
    createUrl: blob => URL.createObjectURL(blob),
    revokeUrl: url => URL.revokeObjectURL(url),
    onState: setState,
  }));
  useEffect(() => () => player.stop(), [player]);
  useEffect(() => {
    if (!active || !plans || !doses || active.id !== s.profileId) return;
    let live = true;
    session.guard(s, loadRecords(active.id, plans, doses, consultations))
      .then(records => {
        if (live && session.isCurrent(s)) setResult({ sid: s.id, attempt, facts: activePlanFacts(records, active.timezone) });
      })
      .catch(() => {
        if (live && session.isCurrent(s)) setResult({ sid: s.id, attempt, facts: null });
      });
    return () => { live = false; };
  }, [active, plans, doses, consultations, session, s, attempt]);

  const facts = result?.sid === s.id && result.attempt === attempt ? result.facts : undefined;
  const rows = facts?.map(f => ({
    id: f.planId,
    name: [f.medicine, f.strength].filter(Boolean).join(" "),
    lines: [
      f.dose && t("summary.dose", { value: f.dose }),
      f.timing && t("summary.timing", { value: f.timing }),
      t("ayuPlan.verified", { date: f.verifiedOn }),
      f.consultationDate ? t("ayuPlan.source", { date: f.consultationDate }) : t("ayuPlan.unknown"),
    ].filter(Boolean),
  }));
  const caption = rows?.map(r => [r.name, ...r.lines].join(". ")).join(". ");
  const read = () => {
    if (session.isCurrent(s) && caption) void player.speak(caption, voiceLocale, s.signal);
  };
  const busy = state === "playing" || state === "loading";
  return (
    <div className="stack">
      <h3>{t("ayuPlan.title")}</h3>
      {facts === null ? <>
        <p role="alert">{t("ayuPlan.error")}</p>
        <button type="button" className="button" onClick={() => retry(attempt + 1)}>{t("visit.emergency.retry")}</button>
      </> : !rows ? <p role="status">{t("visit.prep.loading")}</p> : !rows.length ? <p>{t("ayuPlan.empty")}</p> : <>
        <ul className="stack">{rows.map(row => (
          <li key={row.id}><strong>{row.name}</strong>{row.lines.map((line, i) => <div key={i}>{line}</div>)}</li>
        ))}</ul>
        <button type="button" className="button" onClick={busy ? () => player.stop() : read}>
          {t(busy ? "visit.emergency.stopAudio" : "visit.emergency.readAloud")}
        </button>
        {busy && caption && <p className="caption" lang={voiceLocale}>{caption}</p>}
        {state === "error" && <p role="status">{t("ayu.readaloud.noVoice")}</p>}
      </>}
      <button type="button" className="button" onClick={onDone}>{t("today.sheet.close")}</button>
    </div>
  );
}
