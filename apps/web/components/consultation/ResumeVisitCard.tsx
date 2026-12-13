"use client";

import { useState } from "react";
import type { ConsultationDraft } from "@/lib/consultation/model";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatTime, sourceLabel } from "./labels";

// Draft ids only: whether the person has finished with a visit is not health content.
const KEY = "sva.visitReviewed";

function reviewedIds(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export const unfinishedVisit = (drafts: ConsultationDraft[], reviewed: string[]) =>
  drafts.find((d) => d.retained && d.voice && !reviewed.includes(d.id)) ?? null;

// `drafts` is newest first and belongs to the active profile. Rendered only after they load, so storage exists.
export function ResumeVisitCard({ drafts, onOpen }: { drafts: ConsultationDraft[]; onOpen: (id: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const [dismissed, setDismissed] = useState<string[]>([]);
  if (drafts.length === 0) return null;
  const draft = unfinishedVisit(drafts, [...reviewedIds(), ...dismissed]);
  if (!draft) return null;
  const done = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify([...reviewedIds(), draft.id].slice(-200)));
    } catch {
      // Storage full or blocked: the card returns on the next visit, which loses nothing.
    }
    setDismissed((ids) => [...ids, draft.id]);
  };
  return (
    <section className="card glass-strong stack" aria-labelledby="resume-visit-heading">
      <h2 id="resume-visit-heading" className="section-heading">{t("consultation.resume.title")}</h2>
      <p className="hint">{sourceLabel(draft, t)} · {formatTime(draft.createdAt, locale)}</p>
      <div className="actions">
        <button type="button" className="button button-primary" onClick={() => onOpen(draft.id)}>{t("consultation.resume.open")}</button>
        <button type="button" className="button button-ghost" onClick={done}>{t("consultation.resume.done")}</button>
      </div>
    </section>
  );
}
