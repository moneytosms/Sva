"use client";

import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { useAccount } from "@/lib/account/useAccount";
import type { MedicationPlan } from "@/lib/db/plans";
import { useT } from "@/lib/i18n/context";
import { loadDoseMutes, setDoseMute } from "@/lib/sharing/doses";
import type { SyncContext } from "@/lib/sharing/publish";

type View = { profileId: string; plans: MedicationPlan[]; muted: Record<string, boolean>; loadFailed: boolean };

// Per-medicine switches for caregiver nudges. A switch changes only after the server accepted it,
// so the screen never shows a mute the caregivers do not see.
export function NudgeSettings() {
  const t = useT();
  const { active, plans, doses, observations, sharing, session } = useProfiles();
  const current = useSession();
  const { status } = useAccount();
  const [view, setView] = useState<View | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    if (!active || !plans || !doses || !observations || !sharing || status !== "signed_in") return;
    const profileId = active.id;
    const ac = new AbortController();
    const ctx: SyncContext = { manager: session, session: current, profile: active, repos: { plans, doses, observations, sharing }, signedIn: true, signal: ac.signal };
    Promise.all([plans.listActive(profileId), loadDoseMutes(ctx)]).then(
      ([list, mutes]) => {
        if (ac.signal.aborted || !session.isCurrent(current)) return;
        setView({ profileId, plans: list, muted: mutes.ok ? mutes.muted : {}, loadFailed: !mutes.ok });
      },
      () => {
        if (!ac.signal.aborted && session.isCurrent(current)) setView({ profileId, plans: [], muted: {}, loadFailed: true });
      },
    );
    return () => ac.abort();
  }, [active, plans, doses, observations, sharing, session, current, status]);

  if (status !== "signed_in") {
    return (
      <section>
        <h2>{t("dosesNudge.title")}</h2>
        <p>{t("dosesNudge.signedOut")}</p>
      </section>
    );
  }

  const shown = view && active && view.profileId === active.id ? view : null;

  const toggle = async (planKey: string, muted: boolean) => {
    if (!active || !plans || !doses || !observations || !sharing || !shown) return;
    const profileId = active.id;
    const ctx: SyncContext = { manager: session, session: session.current(), profile: active, repos: { plans, doses, observations, sharing }, signedIn: true };
    const before = shown.muted[planKey] === true;
    const withMute = (value: boolean): void =>
      setView((v) => (v && v.profileId === profileId ? { ...v, muted: { ...v.muted, [planKey]: value } } : v));
    withMute(muted);
    const result = await setDoseMute(ctx, planKey, muted);
    if (!session.isCurrent(ctx.session)) return;
    if (result.status !== "published") {
      withMute(before);
      setSaveFailed(true);
    } else {
      setSaveFailed(false);
    }
  };

  return (
    <section>
      <h2>{t("dosesNudge.title")}</h2>
      <p>{t("dosesNudge.intro")}</p>
      {shown?.loadFailed && <p role="alert">{t("dosesNudge.loadFailed")}</p>}
      {saveFailed && <p role="alert">{t("dosesNudge.saveFailed")}</p>}
      {shown && shown.plans.length === 0 && <p>{t("dosesNudge.empty")}</p>}
      {shown?.plans.map((p) => (
        <label key={p.id} className="switch-row">
          <span>
            <span className="row-title">{p.nameRaw}</span>
            <span className="row-meta">{t("dosesNudge.muteMeta")}</span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={shown.muted[p.candidateId] === true} onChange={(e) => toggle(p.candidateId, e.target.checked)} />
        </label>
      ))}
    </section>
  );
}
