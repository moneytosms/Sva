"use client";

import { Phone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { segmentsFromText } from "@/lib/consultation/segments";
import type { InboxItem } from "@/lib/db/inbox";
import { SymptomRejected } from "@/lib/db/symptoms";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { draftSymptom, MAX_SYMPTOM_CHARS, type OnsetKind } from "@/lib/plan/symptom";
import { StaleSessionError } from "@/lib/session/session";
import { LANG } from "../consultation/labels";
import { useProfiles, useSession } from "../ProfileProvider";

export function Urgent() {
  const t = useT();
  return (
    <div className="urgent" role="alert">
      <p className="urgent-message">{t("today.urgent.message")}</p>
      <p>
        <a className="button button-danger" href="tel:112">
          <Phone size={18} strokeWidth={1.75} aria-hidden="true" /> {t("today.urgent.call112")}
        </a>
      </p>
      <p className="hint">
        {t("today.urgent.disclaimer")} {t("inbox.urgent.note")}
      </p>
    </div>
  );
}

type PanelProps = { item: InboxItem; onDone: () => void; onClose: () => void };

// The user confirms here. Keeping the text as a transcript draft is a retained local record, so it says so.
export function ConsultationPanel({ item, onDone, onClose }: PanelProps) {
  const t = useT();
  const { active, consultations, inbox, session: manager } = useProfiles();
  const session = useSession();
  const [state, setState] = useState<"idle" | "done" | "error">("idle");
  const [draftId, setDraftId] = useState<string | null>(null);
  const confirm = async () => {
    const segs = segmentsFromText(item.text);
    if (!segs.ok || !consultations || !inbox || !active) return setState("error");
    try {
      const createdId = await manager.commit(session, async (pid) => {
        const { draft } = await consultations.create({
          profileId: pid,
          source: item.processingPlace === "cloud" ? "cloud" : item.source === "voice_note" || item.source === "file" ? "local" : "manual",
          fixtureId: null,
          locale: item.locale,
          segments: segs.segments,
        });
        await inbox.markRouted(pid, item.id, "consultation");
        return draft.id;
      });
      setDraftId(createdId);
      setState("done");
      onDone();
    } catch (e) {
      if (!(e instanceof StaleSessionError)) setState("error");
    }
  };
  return (
    <div className="form" role="group" aria-label={t("inbox.route.consultation")}>
      {state !== "done" && <p className="hint">{t("inbox.consultation.explain")}</p>}
      {state === "error" && (
        <p className="notice" role="alert">
          {t("inbox.consultation.fail")}
        </p>
      )}
      {state === "done" ? (
        <p className="hint" role="status">
          {t("inbox.consultation.done")}{" "}
          <Link href={draftId ? `/consultation?id=${encodeURIComponent(draftId)}` : "/consultation"}>{t("inbox.consultation.open")}</Link>
        </p>
      ) : (
        <div className="actions">
          <button type="button" className="button button-primary" onClick={() => void confirm()}>
            {t("inbox.consultation.confirm")}
          </button>
          <button type="button" className="button button-ghost" onClick={onClose}>
            {t("inbox.route.close")}
          </button>
        </div>
      )}
    </div>
  );
}

const ONSETS: { kind: Extract<OnsetKind, "today" | "yesterday" | "not_sure">; label: MessageKey }[] = [
  { kind: "today", label: "inbox.symptom.today" },
  { kind: "yesterday", label: "inbox.symptom.yesterday" },
  { kind: "not_sure", label: "inbox.symptom.not_sure" },
];

// Nothing is saved until Save is pressed, and the urgent-phrase check runs on the words as edited.
export function SymptomPanel({ item, onDone, onClose }: PanelProps) {
  const t = useT();
  const { active, symptoms, inbox, session: manager } = useProfiles();
  const session = useSession();
  const [text, setText] = useState(item.text);
  const [onset, setOnset] = useState<OnsetKind>("not_sure");
  const [state, setState] = useState<"idle" | "urgent" | "done" | "fail" | "profile" | "long">("idle");
  const save = async () => {
    if (!active || !symptoms || !inbox) return;
    const r = draftSymptom({ text, onset: { kind: onset }, now: new Date(), timeZone: active.timezone });
    if (r.kind === "urgent") return setState("urgent");
    if (r.kind === "clarify") return setState("long");
    try {
      await manager.commit(session, async (pid) => {
        await symptoms.record({ activeProfileId: pid, draft: r.draft, id: crypto.randomUUID(), now: new Date() });
        await inbox.markRouted(pid, item.id, "symptom");
      });
      setState("done");
      onDone();
    } catch (e) {
      if (e instanceof StaleSessionError) return;
      if (e instanceof SymptomRejected && e.reason === "urgent") return setState("urgent");
      setState(e instanceof SymptomRejected && e.reason === "profile" ? "profile" : "fail");
    }
  };
  if (state === "urgent") return <Urgent />;
  if (state === "done")
    return (
      <p className="hint" role="status">
        {t("inbox.symptom.done")}
      </p>
    );
  const msg: MessageKey | null = state === "fail" ? "inbox.symptom.fail" : state === "profile" ? "inbox.symptom.profile" : null;
  return (
    <div className="form" role="group" aria-label={t("inbox.route.symptom")}>
      <label htmlFor={`sym-${item.id}`} className="field-label">
        {t("inbox.symptom.label")}
      </label>
      <textarea id={`sym-${item.id}`} className="textarea" lang={LANG[item.locale]} value={text} onChange={(e) => { setText(e.target.value); setState("idle"); }} />
      {state === "long" && (
        <p className="notice" role="alert">
          {t("inbox.symptom.long", { max: MAX_SYMPTOM_CHARS })}
        </p>
      )}
      <p className="step-question">{t("inbox.symptom.onset")}</p>
      <div className="chip-row" role="radiogroup" aria-label={t("inbox.symptom.onset")}>
        {ONSETS.map((o) => (
          <button key={o.kind} type="button" role="radio" aria-checked={onset === o.kind} className="chip" onClick={() => setOnset(o.kind)}>
            {t(o.label)}
          </button>
        ))}
      </div>
      <p className="hint">{t("inbox.symptom.hint")}</p>
      {msg && (
        <p className="notice" role="alert">
          {t(msg)}
        </p>
      )}
      <div className="actions">
        <button type="button" className="button button-primary" disabled={!text.trim()} onClick={() => void save()}>
          {t("inbox.symptom.confirm")}
        </button>
        <button type="button" className="button button-ghost" onClick={onClose}>
          {t("inbox.route.close")}
        </button>
      </div>
    </div>
  );
}
