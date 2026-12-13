"use client";

import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { RECORDS_CHANGED } from "@/lib/agent/events";
import type { SnoozeMinutes } from "@/lib/db/snoozes";
import { useT } from "@/lib/i18n/context";
import { type DoseState, type Occurrence, todaysOccurrences } from "@/lib/plan/occurrences";
import { snoozeChoices, snoozeEnd } from "@/lib/plan/snooze";

type Row = Record<string, unknown>;
type PendingAction =
  | { kind: "taken"; occurrenceId: string; name: string; time: string }
  | { kind: "snooze"; occurrenceId: string; name: string; time: string; previewedAt: Date };

const str = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const isOpenState = (v: unknown): boolean => v === "due" || v === "snoozed" || v === "upcoming" || v === "not_reported";

const tapBtn = { minHeight: 48 };
const actionRow = { display: "flex", flexWrap: "wrap" as const, gap: 8, marginTop: 8 };
const SNOOZE_KEY: Record<SnoozeMinutes, "today.dose.snooze15" | "today.dose.snooze30" | "today.dose.snooze60"> = {
  15: "today.dose.snooze15",
  30: "today.dose.snooze30",
  60: "today.dose.snooze60",
};

function DoseActionConfirm({
  pending,
  busy,
  timeZone,
  onConfirmTaken,
  onConfirmSnooze,
  onCancel,
}: {
  pending: PendingAction;
  busy: boolean;
  timeZone: string;
  onConfirmTaken: () => void;
  onConfirmSnooze: (minutes: SnoozeMinutes) => void;
  onCancel: () => void;
}) {
  const t = useT();
  if (pending.kind === "taken") {
    return (
      <div className="notice" role="region" aria-label={t("agent.dose.title")} style={{ marginTop: 8 }}>
        <p style={{ fontWeight: 600 }}>{t("agent.dose.title")}</p>
        <p>{t("agent.dose.readback", { name: pending.name, time: pending.time, status: t("today.dose.statusTaken") })}</p>
        <div style={actionRow}>
          <button type="button" className="button button-primary button-large" style={tapBtn} disabled={busy} onClick={onConfirmTaken}>
            {t("voiceMode.yes")}
          </button>
          <button type="button" className="button button-glass button-large" style={tapBtn} disabled={busy} onClick={onCancel}>
            {t("voiceMode.no")}
          </button>
        </div>
      </div>
    );
  }
  const choices = snoozeChoices(pending.previewedAt, timeZone);
  return (
    <div className="notice" role="region" aria-label={t("today.dose.snoozeTitle")} style={{ marginTop: 8 }}>
      <p style={{ fontWeight: 600 }}>{t("today.dose.snoozeGroup", { name: pending.name })}</p>
      {choices.length ? (
        <div style={actionRow}>
          {choices.map((m) => (
            <button key={m} type="button" className="button button-primary button-large" style={tapBtn} disabled={busy} onClick={() => onConfirmSnooze(m)}>
              {t(SNOOZE_KEY[m])}
            </button>
          ))}
        </div>
      ) : (
        <p>{t("today.dose.noSnooze")}</p>
      )}
      <div style={actionRow}>
        <button type="button" className="button button-glass button-large" style={tapBtn} disabled={busy} onClick={onCancel}>
          {t("today.dose.cancel")}
        </button>
      </div>
    </div>
  );
}

export function DoseCardView({ card, className }: { card: { kind: "today" | "medicines" } & Record<string, unknown>; className?: string }) {
  const t = useT();
  const { session: manager, active, plans, doses } = useProfiles();
  const session = useSession();
  const timeZone = active?.timezone ?? "Asia/Kolkata";
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, DoseState>>({});
  const [medOpen, setMedOpen] = useState<Record<string, Occurrence>>({});
  const profileId = session.profileId;

  useEffect(() => {
    if (card.kind !== "medicines" || !profileId || !plans || !doses || active?.id !== profileId) return;
    let live = true;
    void (async () => {
      try {
        const [activePlans, reports, prefs, snoozes] = await manager.guard(session, Promise.all([
          plans.listActive(profileId),
          doses.reports(profileId),
          doses.reminderPrefs(profileId),
          doses.snoozes(profileId),
        ]));
        if (!live) return;
        const occs = todaysOccurrences(activePlans, reports, prefs, new Date(), timeZone, snoozes);
        const byMed: Record<string, Occurrence> = {};
        for (const o of occs) {
          if (isOpenState(o.state) && !byMed[o.planId]) byMed[o.planId] = o;
        }
        setMedOpen(byMed);
      } catch {
        // Guard rejects on profile switch; ignore stale load.
      }
    })();
    return () => { live = false; };
  }, [card.kind, plans, doses, active?.id, profileId, session, manager, timeZone]);

  async function commitTaken(occurrenceId: string) {
    if (!doses || !profileId) { setStatusNote(t("today.dose.saveReportError")); setPending(null); return; }
    setBusy(true);
    setStatusNote(null);
    try {
      const r = await manager.commit(session, () => doses.report({ activeProfileId: profileId, occurrenceId, status: "taken", now: new Date() }));
      setOverrides((prev) => ({ ...prev, [occurrenceId]: r.report.status }));
      setStatusNote(t(r.created ? "today.dose.saved" : "today.dose.already", { status: t("today.dose.statusTaken") }));
      if (typeof window !== "undefined") window.dispatchEvent(new Event(RECORDS_CHANGED));
    } catch {
      setStatusNote(t("today.dose.saveReportError"));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  async function commitSnooze(occurrenceId: string, previewedAt: Date, minutes: SnoozeMinutes) {
    if (!doses || !profileId) { setStatusNote(t("today.dose.snoozeSaveError")); setPending(null); return; }
    setBusy(true);
    setStatusNote(null);
    try {
      const r = await manager.commit(session, () => doses.snooze({
        activeProfileId: profileId,
        occurrenceId,
        minutes,
        until: snoozeEnd(previewedAt, minutes),
        previewedAt,
        now: new Date(),
      }));
      setOverrides((prev) => ({ ...prev, [occurrenceId]: "snoozed" }));
      setStatusNote(t(r.created ? "today.dose.snoozed" : "today.dose.alreadySnoozed", { time: r.snooze.until }));
      if (typeof window !== "undefined") window.dispatchEvent(new Event(RECORDS_CHANGED));
    } catch {
      setStatusNote(t("today.dose.snoozeSaveError"));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  const stateLabel = (v: unknown) =>
    v === "upcoming" || v === "due" || v === "snoozed" || v === "not_reported" || v === "taken" || v === "skipped"
      ? t(`ayu.answer.state.${v}`)
      : str(v);

  const title = card.kind === "today" ? t("voiceMode.today") : t("voiceMode.medicines");
  const emptyText = card.kind === "today" ? t("voiceMode.todayNone") : t("voiceMode.medicinesNone");
  const items = rows(card.items);

  return (
    <section className={`card glass ${className ?? ""}`} data-kind={card.kind} aria-label={title}>
      <h2 className="section-title">{title}</h2>
      {statusNote && <p role="status" className="notice">{statusNote}</p>}
      {items.length ? (
        <ul className="rows">
          {items.map((item, i) => {
            const medId = str(item.medicationId);
            const occ = card.kind === "today" ? null : medOpen[medId];
            const occurrenceId = card.kind === "today" ? str(item.occurrenceId) : (occ?.id ?? "");
            const rawState = card.kind === "today" ? item.state : occ?.state;
            const effectiveState = (occurrenceId && overrides[occurrenceId]) || rawState;
            const name = str(item.name);
            const time = card.kind === "today" ? str(item.time) : (occ?.reminderTime ?? list(item.times)[0] ?? "");
            const meta = card.kind === "today"
              ? [str(item.dose), str(item.time)].filter(Boolean).join(" · ")
              : [str(item.dose), list(item.times).join(", ")].filter(Boolean).join(" · ");
            const canAct = Boolean(occurrenceId && isOpenState(effectiveState));
            const isPendingHere = Boolean(pending && pending.occurrenceId === occurrenceId);

            return (
              <li key={occurrenceId || medId || String(i)} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                  <span className="row-title" style={{ fontSize: "1.05rem" }}>
                    {card.kind === "medicines" ? [name, str(item.strength)].filter(Boolean).join(" ") : name}
                  </span>
                  {Boolean(effectiveState) && <span className="state">{stateLabel(effectiveState)}</span>}
                </div>
                {meta && <span className="row-meta">{meta}</span>}
                {canAct && !isPendingHere && (
                  <div style={actionRow}>
                    <button
                      type="button"
                      className="button button-primary button-large"
                      style={tapBtn}
                      aria-label={t("today.dose.reportAria", { name, when: time })}
                      onClick={() => setPending({ kind: "taken", occurrenceId, name, time })}
                    >
                      {t("today.dose.takenWord")}
                    </button>
                    <button
                      type="button"
                      className="button button-glass button-large"
                      style={tapBtn}
                      aria-label={t("today.dose.snoozeAria", { name, when: time })}
                      onClick={() => setPending({ kind: "snooze", occurrenceId, name, time, previewedAt: new Date() })}
                    >
                      {t("today.dose.snooze")}
                    </button>
                  </div>
                )}
                {isPendingHere && pending && (
                  <DoseActionConfirm
                    pending={pending}
                    busy={busy}
                    timeZone={timeZone}
                    onConfirmTaken={() => void commitTaken(pending.occurrenceId)}
                    onConfirmSnooze={(m) => pending.kind === "snooze" && void commitSnooze(pending.occurrenceId, pending.previewedAt, m)}
                    onCancel={() => setPending(null)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hint">{emptyText}</p>
      )}
    </section>
  );
}
