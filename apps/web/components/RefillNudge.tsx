"use client";

import { useEffect, useRef, useState } from "react";
import type { StoredReport } from "@/lib/db/doses";
import type { MedicationPlan } from "@/lib/db/plans";
import type { RefillRecord } from "@/lib/db/refills";
import { useT } from "@/lib/i18n/context";
import { computeRefillStatus } from "@/lib/plan/refill";
import { StaleSessionError } from "@/lib/session/session";
import { useProfiles, useSession } from "./ProfileProvider";
import styles from "./refill.module.css";

type Data = { profileId: string; plans: MedicationPlan[]; records: RefillRecord[]; reports: StoredReport[] };
type Edit = { sid: string; candidateId: string; value: string; error: "invalid" | "failed" | null };

const shown = (n: number) => Number(n.toFixed(2));

export function RefillNudge() {
  const { active, plans, refills, session: manager } = useProfiles();
  const session = useSession();
  const t = useT();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [reload, setReload] = useState(0);
  // Keyboard users land back on the row's Set/Update button once the form closes.
  const focusTo = useRef<string | null>(null);

  useEffect(() => {
    if (!focusTo.current || edit) return;
    document.getElementById(`refill-open-${focusTo.current}`)?.focus();
    focusTo.current = null;
  });

  useEffect(() => {
    if (!plans || !refills || !active) return;
    let live = true;
    const profileId = active.id;
    const s = manager.current();
    manager
      .guard(s, Promise.all([plans.listActive(profileId), refills.list(profileId), refills.listStoredTakenReports(profileId)]))
      .then(([p, records, reports]) => {
        if (!live) return;
        setFailed(false);
        setData({ profileId, plans: p, records, reports });
      })
      .catch((e) => {
        if (live && !(e instanceof StaleSessionError)) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [plans, refills, active, manager, reload]);

  if (!active || !refills) return null;
  const mine = data && data.profileId === active.id ? data : null;

  const commit = async (candidateId: string, write: (id: string) => Promise<unknown>) => {
    try {
      await manager.commit(session, write);
      setEdit(null);
      focusTo.current = candidateId;
      setReload((n) => n + 1);
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setEdit((cur) => ({ sid: session.id, candidateId, value: cur?.value ?? "", error: "failed" }));
    }
  };

  const save = (candidateId: string, value: string) => {
    const n = Number(value.trim().replace(",", "."));
    if (value.trim() === "" || !Number.isFinite(n) || n < 0) return setEdit({ sid: session.id, candidateId, value, error: "invalid" });
    void commit(candidateId, (id) => refills.setCount(id, candidateId, n));
  };

  return (
    <div className="refills">
      <h2 className="adherence-title">{t("refills.heading")}</h2>
      {failed && !mine ? (
        <div>
          <p className="notice" role="alert">{t("refills.loadFailed")}</p>
          <button type="button" className="button" onClick={() => setReload((n) => n + 1)}>{t("ux.records2.retry")}</button>
        </div>
      ) : null}
      {!failed && !mine ? <div className={styles.skeleton} role="status" aria-label={t("ux.records2.loading")} /> : null}
      {mine && mine.plans.length === 0 ? <p className="empty">{t("refills.empty")}</p> : null}
      {mine?.plans.map((plan) => {
        const record = mine.records.find((r) => r.candidateId === plan.candidateId) ?? null;
        const status = computeRefillStatus(plan, record, mine.reports);
        // A form from an earlier session (profile switch) is dropped.
        const editing = edit?.sid === session.id && edit.candidateId === plan.candidateId ? edit : null;
        const inputId = `refill-${plan.candidateId}`;
        return (
          <div key={plan.candidateId} className={styles.row}>
            <div className={styles.head}>
              <p className={styles.name}>{plan.nameRaw}</p>
              <p className={styles.count}>{status.known ? t("refills.onHand", { count: shown(status.remaining) }) : t("refills.notSet")}</p>
            </div>
            {status.known && status.shouldNudge ? (
              <div className="notice" role="status">
                <strong>{t("refills.nudgeTitle")}</strong>
                <p className={styles.nudge}>
                  {Number.isFinite(status.daysLeft) ? `${t("refills.daysLeft", { count: Math.floor(status.daysLeft) })} ` : ""}
                  {t("refills.askRefill")}
                </p>
              </div>
            ) : null}
            {editing ? (
              <form
                className="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  save(plan.candidateId, editing.value);
                }}
              >
                <div className="field">
                  <label className="field-label" htmlFor={inputId}>
                    {t("refills.inputLabel", { name: plan.nameRaw })}
                  </label>
                  <input
                    id={inputId}
                    className="input"
                    inputMode="decimal"
                    autoComplete="off"
                    autoFocus
                    value={editing.value}
                    aria-invalid={editing.error === "invalid"}
                    onChange={(e) => setEdit({ sid: session.id, candidateId: plan.candidateId, value: e.target.value, error: null })}
                  />
                </div>
                {editing.error ? <p className="notice" role="alert">{t(editing.error === "invalid" ? "refills.invalid" : "refills.saveFailed")}</p> : null}
                <div className={styles.actions}>
                  <button type="submit" className="button button-primary">
                    {t("refills.save")}
                  </button>
                  <button type="button" className="button" onClick={() => {
                    setEdit(null);
                    focusTo.current = plan.candidateId;
                  }}>
                    {t("refills.cancel")}
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.actions}>
                <button id={`refill-open-${plan.candidateId}`} type="button" className="button" onClick={() => setEdit({ sid: session.id, candidateId: plan.candidateId, value: status.known ? String(shown(status.remaining)) : "", error: null })}>
                  {t(record ? "refills.update" : "refills.set")}
                </button>
                {record ? (
                  <button type="button" className="button" onClick={() => void commit(plan.candidateId, (id) => refills.clearCount(id, plan.candidateId))}>
                    {t("refills.clear")}
                  </button>
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
