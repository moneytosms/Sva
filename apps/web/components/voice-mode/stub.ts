// Stand-in for lib/agent (#453) with its event and card shapes. Delete when the real loop is wired.
// It reads this profile's records only: no request, no write.
import { loadRecords } from "@/lib/ayu/answer";
import { fmtQty } from "@/lib/plan/format";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import type { ConsultationRepository } from "@/lib/db/consultations";
import type { DoseRepository } from "@/lib/db/doses";
import type { PlanRepository } from "@/lib/db/plans";
import type { Profile } from "@/lib/db/profiles";
import { createT } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import type { Session } from "@/lib/session/session";

export type ConfirmCard = { kind: "confirm"; title: string; readback: string; fields: { label: string; value: string }[] };
export type AgentCard = { kind: string } & Record<string, unknown>;
export type AgentEvent =
  | { type: "thinking" }
  | { type: "tool"; name: string; summary: string }
  | { type: "card"; card: AgentCard }
  | { type: "confirm"; card: ConfirmCard }
  | { type: "say"; text: string }
  | { type: "urgent" }
  | { type: "unavailable"; reason: "consent" | "provider" | "timeout" };

export type AgentMemory = { confirm: ((yes: boolean) => void) | null };
export const createAgentMemory = (): AgentMemory => ({ confirm: null });
export function answerConfirm(memory: AgentMemory, yes: boolean): void {
  memory.confirm?.(yes);
  memory.confirm = null;
}
// The stand-in makes no outside call, so there is nothing to grant.
export function grantAgentConsent(profileId: string): void {
  void profileId;
}

export type AgentDeps = {
  session: Session;
  memory: AgentMemory;
  profile: Profile;
  repos: { plans: PlanRepository | null; doses: DoseRepository | null; consultations: ConsultationRepository | null };
  setLocale: (locale: LocaleCode) => Promise<void>;
};

const MEDICINES = /\b(medicines?|medications?|tablets?|pills?)\b|दवा|മരുന്ന്/i;
const TODAY = /\b(today|did i take|doses?)\b|आज|ഇന്ന്/i;

export async function* runAgentTurn(utterance: string, d: AgentDeps): AsyncIterable<AgentEvent> {
  yield { type: "thinking" };
  const { plans: planRepo, doses: doseRepo, consultations } = d.repos;
  const t = createT(d.profile.locale);
  if (!planRepo || !doseRepo) return;
  const today = TODAY.test(utterance);
  if (!today && !MEDICINES.test(utterance)) {
    yield { type: "say", text: t("voiceMode.stubHelp") };
    return;
  }
  const r = await loadRecords(d.profile.id, planRepo, doseRepo, consultations);
  const plans = r.plans.filter((p) => p.profileId === d.profile.id && p.status === "active");
  const occurrences = todaysOccurrences(plans, r.reports, r.prefs, new Date(), d.profile.timezone, r.snoozes);
  const name = (p: (typeof plans)[number]) => [p.nameRaw, fmtQty(p.strength)].filter(Boolean).join(" ");
  const times = (planId: string) =>
    occurrences.filter((o) => o.planId === planId).map((o) => o.medicalTime ?? o.reminderTime);
  if (today) {
    const doses = occurrences.flatMap((o) => {
      const p = plans.find((x) => x.id === o.planId);
      return p ? [{ id: o.id, medicine: name(p), when: o.medicalTime ?? o.reminderTime, state: o.state }] : [];
    });
    yield { type: "card", card: { kind: "today", doses } };
    yield { type: "say", text: doses.length ? doses.map((x) => `${x.medicine}, ${x.when}.`).join(" ") : t("voiceMode.todayNone") };
    return;
  }
  const items = plans.map((p) => ({ id: p.id, name: name(p), detail: fmtQty(p.dose) ?? "", times: times(p.id) }));
  yield { type: "card", card: { kind: "medicines", items } };
  yield {
    type: "say",
    text: items.length
      ? `${t("voiceMode.medicinesSay")} ${items.map((i) => `${i.name}.`).join(" ")}`
      : t("voiceMode.medicinesNone"),
  };
}
