"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/shell/AppShell";
import { LoadingState } from "@/components/ui/StateView";
import { useT } from "@/lib/i18n/context";
import { addDays, localDateIn } from "@/lib/plan/dates";
import { buildSummary, defaultRange, rangeProblem, type Summary, summaryFileName, summaryRows, summaryText } from "@/lib/plan/summary";
import { useProfiles, useSession } from "./ProfileProvider";
import styles from "./PreVisitSummary.module.css";

export function SummaryHeader() {
  const t = useT();
  return (
    <div className="no-print">
      <PageHeader title={t("visit.sum.title")} />
    </div>
  );
}

// Like ExportProfile, the range and the shown summary are tied to the session they
// were made in. Switching profile starts a new session, so both are dropped and a
// summary can never be printed or downloaded under another profile.
export function PreVisitSummary() {
  const t = useT();
  const { active, exporter, session } = useProfiles();
  const s = useSession();
  const [range, setRange] = useState<{ sid: string; from: string; to: string } | null>(null);
  const [shown, setShown] = useState<{ sid: string; profileId: string; summary: Summary } | null>(null);
  const [msg, setMsg] = useState<{ sid: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!active || !exporter) return;
    let live = true;
    const sess = s;
    const def = defaultRange(new Date(), active.timezone);
    session.guard(sess, exporter.build(active.id)).then(
      (data) => {
        if (!live) return;
        const tz = data.profile.timezone;
        const summary = buildSummary(
          summaryRows(data),
          { from: def.from, to: def.to, timeZone: tz, generatedAt: new Date(data.generatedAt) },
          t,
        );
        setShown({ sid: sess.id, profileId: data.profile.id, summary });
      },
      () => {
        if (live && session.isCurrent(sess)) setMsg({ sid: sess.id, text: t("visit.sum.readFailed") });
      },
    );
    return () => {
      live = false;
    };
  }, [active, exporter, session, s, attempt, t]);

  if (!active || !exporter) return <p className="empty">{t("visit.sum.chooseProfile")}</p>;

  const now = new Date();
  const today = localDateIn(now, active.timezone);
  const preset7 = { from: addDays(today, -6), to: today };
  const preset30 = defaultRange(now, active.timezone);
  const cur = range && range.sid === s.id ? range : { sid: s.id, ...preset30 };
  const problem = rangeProblem(cur.from, cur.to, today, t);
  const open = shown && shown.sid === s.id && shown.profileId === active.id ? shown.summary : null;
  const note = msg && msg.sid === s.id ? msg.text : null;

  const generate = (from: string, to: string) => {
    if (rangeProblem(from, to, today, t)) return;
    const sess = session.current();
    setBusy(true);
    setMsg(null);
    session.guard(sess, exporter.build(active.id)).then(
      (data) => {
        setBusy(false);
        const tz = data.profile.timezone;
        const summary = buildSummary(summaryRows(data), { from, to, timeZone: tz, generatedAt: new Date(data.generatedAt) }, t);
        setShown({ sid: sess.id, profileId: data.profile.id, summary });
      },
      () => {
        setBusy(false);
        if (session.isCurrent(sess)) setMsg({ sid: sess.id, text: t("visit.sum.readFailed") });
      },
    );
  };

  const change = (patch: { from?: string; to?: string }) => {
    setRange({ ...cur, ...patch });
    setShown(null);
    setMsg(null);
  };

  const applyPreset = (preset: { from: string; to: string }) => {
    setRange({ sid: s.id, ...preset });
    setMsg(null);
    generate(preset.from, preset.to);
  };

  const make = () => {
    if (problem) return;
    generate(cur.from, cur.to);
  };

  const download = (sum: Summary) => {
    const url = URL.createObjectURL(new Blob([summaryText(sum, t)],{ type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = summaryFileName(sum);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setMsg({ sid: s.id, text: t("visit.sum.downloaded", { file: a.download }) });
  };

  const failed = note === t("visit.sum.readFailed");
  return (
    <>
      <section className={`no-print ${styles.controls}`} aria-labelledby="range-heading">
        <h2 id="range-heading" className="section-heading">
          {t("visit.sum.period")}
        </h2>
        <div className={styles.row}>
          <div className="chip-row" role="group" aria-label={t("visit.sum.quick")}>
            <button type="button" className={`chip ${styles.touch}`} aria-pressed={cur.from === preset7.from && cur.to === preset7.to} disabled={busy} onClick={() => applyPreset(preset7)}>
              {t("visit.sum.days7")}
            </button>
            <button type="button" className={`chip ${styles.touch}`} aria-pressed={cur.from === preset30.from && cur.to === preset30.to} disabled={busy} onClick={() => applyPreset(preset30)}>
              {t("visit.sum.days30")}
            </button>
          </div>
          <label className="field">
            <span className="field-label">{t("visit.sum.from")}</span>
            <input type="date" className="input" max={today} value={cur.from} onChange={(e) => change({ from: e.target.value })} />
          </label>
          <label className="field">
            <span className="field-label">{t("visit.sum.to")}</span>
            <input type="date" className="input" max={today} value={cur.to} onChange={(e) => change({ to: e.target.value })} />
          </label>
          <button type="button" className={`button button-primary ${styles.touch}`} disabled={busy || !!problem} onClick={make}>
            {t("visit.sum.make")}
          </button>
        </div>
        {problem && (
          <p className="hint" role="alert">
            {problem}
          </p>
        )}
        {note && (
          <p className={failed ? "notice" : "hint"} role={failed ? "alert" : "status"}>
            {note}
          </p>
        )}
        {failed && (
          <button type="button" className={`button button-glass ${styles.touch}`} onClick={() => { setMsg(null); setAttempt((n) => n + 1); }}>
            {t("ux.error.retry")}
          </button>
        )}
        {!open && !note && <LoadingState lines={4} />}
      </section>
      {open && (
        <article className="summary" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="section-heading">
            {t("visit.sum.heading", { name: open.profileName })}
          </h2>
          <p className="hint">{t("visit.sum.periodLine", { range: open.rangeLabel })}</p>
          <p className="hint">{open.generatedLabel}</p>
          <div className={`actions no-print ${styles.actions}`}>
            <button type="button" className={`button button-primary ${styles.touch}`} onClick={() => window.print()}>
              {t("visit.sum.print")}
            </button>
            <button type="button" className={`button ${styles.touch}`} onClick={() => download(open)}>
              {t("visit.sum.download")}
            </button>
          </div>
          {open.sections.map((sec) => (
            <section key={sec.heading} className="section summary-section">
              <h3 className="section-heading">{sec.heading}</h3>
              <p className="hint">{sec.intro}</p>
              {sec.groups.map((g) => (
                <div key={g.heading} className="summary-group">
                  <h4 className="field-label">{g.heading}</h4>
                  {g.note && <p className="hint">{g.note}</p>}
                  {g.items.length ? (
                    <ul className="rows">
                      {g.items.map((i, n) => (
                        <li key={n} className="row">
                          <span className="row-title">{i.text}</span>
                          {i.details.map((d, k) => (
                            <span key={k} className="row-meta">
                              {d}
                            </span>
                          ))}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="hint">{t("summary.none")}</p>
                  )}
                </div>
              ))}
            </section>
          ))}
        </article>
      )}
    </>
  );
}
