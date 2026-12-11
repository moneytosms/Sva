"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { useAccount } from "@/lib/account/useAccount";
import type { MedicationPlan } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import { loadDoseMutes, setDoseMute } from "@/lib/sharing/doses";
import type { SyncContext } from "@/lib/sharing/publish";

type View = { profileId: string; plans: MedicationPlan[]; muted: Record<string, boolean>; loadFailed: boolean };

// Per-medicine switches for caregiver nudges. Unmounting while signed out or switching profiles
// drops stale view state, and toggles are serialized so rapid changes never overwrite each other.
export function NudgeSettings() {
  const t = useT();
  const { active } = useProfiles();
  const { status } = useAccount();

  if (status !== "signed_in") {
    return (
      <section className="card glass">
        <h2 className="section-heading">{t("dosesNudge.title")}</h2>
        <p className="hint">{t("dosesNudge.signedOut")}</p>
      </section>
    );
  }

  return <NudgeSettingsLoaded key={active?.id ?? "none"} />;
}

function NudgeSettingsLoaded() {
  const t = useT();
  const { active, plans, doses, observations, sharing, session } = useProfiles();
  const current = useSession();
  const [view, setView] = useState<View | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const confirmedRef = useRef<Record<string, boolean>>({});
  const seqRef = useRef<Record<string, number>>({});
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const toggleAcRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const toggleAc = new AbortController();
    toggleAcRef.current = toggleAc;
    return () => {
      toggleAc.abort();
      toggleAcRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!active || !plans || !doses || !observations || !sharing) return;
    const profileId = active.id;
    const ac = new AbortController();
    const ctx: SyncContext = { manager: session, session: current, profile: active, repos: { plans, doses, observations, sharing }, signedIn: true, signal: ac.signal };
    Promise.all([plans.listActive(profileId), loadDoseMutes(ctx)]).then(
      ([list, mutes]) => {
        if (ac.signal.aborted || !session.isCurrent(current)) return;
        const muted = mutes.ok ? mutes.muted : {};
        confirmedRef.current = { ...muted };
        setView({ profileId, plans: list, muted, loadFailed: !mutes.ok });
      },
      () => {
        if (!ac.signal.aborted && session.isCurrent(current)) setView({ profileId, plans: [], muted: {}, loadFailed: true });
      },
    );
    return () => ac.abort();
  }, [active, plans, doses, observations, sharing, session, current]);

  const shown = view && active && view.profileId === active.id ? view : null;

  const toggle = (planKey: string, muted: boolean) => {
    if (!active || !plans || !doses || !observations || !sharing || !shown) return;
    const profileId = active.id;
    const signal = toggleAcRef.current?.signal;
    const ctx: SyncContext = { manager: session, session: session.current(), profile: active, repos: { plans, doses, observations, sharing }, signedIn: true, signal };
    const nextSeq = (seqRef.current[planKey] ?? 0) + 1;
    seqRef.current[planKey] = nextSeq;
    const withMute = (value: boolean): void =>
      setView((v) => (v && v.profileId === profileId ? { ...v, muted: { ...v.muted, [planKey]: value } } : v));
    withMute(muted);
    queueRef.current = queueRef.current.then(async () => {
      if (signal?.aborted || !session.isCurrent(ctx.session)) return;
      const result = await setDoseMute(ctx, planKey, muted);
      if (signal?.aborted || !session.isCurrent(ctx.session)) return;
      if (result.status === "published") {
        confirmedRef.current[planKey] = muted;
        if (seqRef.current[planKey] === nextSeq) setSaveFailed(false);
      } else if (seqRef.current[planKey] === nextSeq) {
        withMute(confirmedRef.current[planKey] === true);
        setSaveFailed(true);
      }
    });
  };

  return (
    <section className="card glass">
      <h2 className="section-heading">{t("dosesNudge.title")}</h2>
      <p className="hint">{t("dosesNudge.intro")}</p>
      {shown?.loadFailed && <p className="notice" role="alert">{t("dosesNudge.loadFailed")}</p>}
      {saveFailed && <p className="notice" role="alert">{t("dosesNudge.saveFailed")}</p>}
      {shown && shown.plans.length === 0 && <p className="hint">{t("dosesNudge.empty")}</p>}
      {shown && shown.plans.length > 0 && (
        <ul className="rows">
          {shown.plans.map((p) => (
            <li key={p.id} className="row" style={{ gridTemplateColumns: "minmax(0, 1fr)", paddingBlock: 2 }}>
              <label className="switch-row">
                <span>
                  <span className="row-title">{p.nameRaw}</span>
                  <span className="row-meta">{t("dosesNudge.muteMeta")}</span>
                </span>
                <input type="checkbox" role="switch" className="switch" checked={shown.muted[p.candidateId] === true} onChange={(e) => toggle(p.candidateId, e.target.checked)} />
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
