"use client";

import { useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import type { AyuTask } from "@/lib/ayu/tasks";
import { filterSummary, itemKey, sectionKeys, type SectionKey } from "@/lib/ayu/tasks/visitPrepView";
import { useT } from "@/lib/i18n/context";
import { buildSummary, defaultRange, rangeProblem, summaryFileName, summaryRows, summaryText, type Summary } from "@/lib/plan/summary";
import { isNative } from "@/lib/platform/runtime";

const labels = { verified: "summary.section.verified", reports: "summary.section.patient", review: "summary.section.review" } as const;

export function VisitPrepTask({ onDone }: { task: Extract<AyuTask, { kind: "visitPrep" }>; onDone: () => void }) {
  const t = useT();
  const { active, exporter, session } = useProfiles();
  const current = useSession();
  const [s] = useState(current);
  const [range, setRange] = useState(() => defaultRange(new Date(), active?.timezone ?? "UTC"));
  const [sections, setSections] = useState(new Set<SectionKey>());
  const [removed, setRemoved] = useState(new Set<string>());
  const [snapshot, setSnapshot] = useState<Summary>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [cancelled] = useState(() => new AbortController());
  if (!active || !exporter || current.id !== s.id || active.id !== s.profileId || cancelled.signal.aborted) return null;
  const today = defaultRange(new Date(), active.timezone).to;
  const problem = rangeProblem(range.from, range.to, today, t);
  const live = () => !cancelled.signal.aborted && session.isCurrent(s);
  const next = async () => {
    if (!live() || busy || !sections.size || problem) return;
    setBusy(true);
    setNote("");
    try {
      const data = await session.guard(s, exporter.build(active.id));
      if (live() && data.profile.id === s.profileId) {
        setSnapshot(buildSummary(summaryRows(data), { ...range, timeZone: active.timezone, generatedAt: new Date(data.generatedAt) }, t));
      }
    } catch {
      if (live()) setNote(t("visit.sum.readFailed"));
    } finally {
      if (live()) setBusy(false);
    }
  };
  const selectedIndices = sectionKeys.flatMap((key, i) => sections.has(key) ? [i] : []);
  const edited = snapshot && filterSummary(snapshot, sections, removed);
  const share = async () => {
    if (!live() || !edited || busy) return;
    setBusy(true);
    setNote("");
    try {
      const text = summaryText(edited, t);
      if (isNative()) {
        const { Share } = await import("@capacitor/share");
        if (live()) await Share.share({ text });
      } else {
        await navigator.share({ text });
      }
    } catch (e) {
      if (live() && !(e instanceof Error && (e.name === "AbortError" || /cancel/i.test(e.message)))) {
        setNote(t("ayuVisitPrep.shareError"));
      }
    } finally {
      if (live()) setBusy(false);
    }
  };
  const download = () => {
    if (!live() || !edited || busy) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([summaryText(edited, t)], { type: "text/plain;charset=utf-8" }));
    a.download = summaryFileName(edited);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
    setNote(t("visit.sum.downloaded", { file: a.download }));
  };
  return (
    <div className="stack">
      <h3>{t("ayuVisitPrep.title")}</h3>
      {!edited || !snapshot ? <>
        <fieldset className="stack" disabled={busy}>
          <legend>{t("ayuVisitPrep.select")}</legend>
          {(["from", "to"] as const).map(k => <label key={k}>
            {t(k === "from" ? "visit.sum.from" : "visit.sum.to")}
            <input type="date" value={range[k]} max={today} onChange={e => setRange({ ...range, [k]: e.target.value })} />
          </label>)}
          {sectionKeys.map(key => <label key={key}>
            <input type="checkbox" checked={sections.has(key)} onChange={e => {
              const updated = new Set(sections);
              if (e.target.checked) updated.add(key);
              else updated.delete(key);
              setSections(updated);
            }} /> {t(labels[key])}
          </label>)}
        </fieldset>
        {problem && <p role="alert">{problem}</p>}
        <button type="button" className="button button-primary" disabled={busy || !sections.size || !!problem} onClick={next}>
          {t(busy ? "visit.prep.loading" : "today.dose.next")}
        </button>
      </> : <>
        <p>{t("summary.profile", { name: edited.profileName })}<br />{edited.rangeLabel}<br />{edited.generatedLabel}</p>
        {edited.sections.map((section, index) => {
          const si = selectedIndices[index];
          return <section key={si}>
            <h4>{section.heading}</h4><p>{section.intro}</p>
            {section.groups.map((group, gi) => <div key={gi}>
              <h5>{group.heading}</h5>
              {group.note && <p>{group.note}</p>}
              {!group.items.length && <p>{t("summary.none")}</p>}
              {group.items.map(item => {
                const id = itemKey(si, gi, snapshot.sections[si].groups[gi].items.indexOf(item));
                return <div key={id}>
                  <strong>{item.text}</strong>
                  {item.details.map((detail, i) => <div key={i}>{detail}</div>)}
                  <button type="button" className="button" disabled={busy}
                    aria-label={t("visit.prep.removeAria", { text: item.text })}
                    onClick={() => setRemoved(new Set(removed).add(id))}>{t("visit.prep.remove")}</button>
                </div>;
              })}
            </div>)}
          </section>;
        })}
        <button type="button" className="button button-primary" disabled={busy} onClick={share}>{t("visit.emergency.shareText")}</button>
        <button type="button" className="button" disabled={busy} onClick={download}>{t("ayuVisitPrep.download")}</button>
      </>}
      {note && <p role="status">{note}</p>}
      <button type="button" className="button" onClick={() => { cancelled.abort(); setSnapshot(undefined); onDone(); }}>
        {t("today.dose.cancel")}
      </button>
    </div>
  );
}
