"use client";

import { useState } from "react";
import type { ConsultationDraft } from "@/lib/consultation/model";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatTime, sourceLabel } from "./labels";

// "Not now" lasts until the page reloads: an unreviewed visit is offered again. Nothing is stored.
const dismissed = new Set<string>();
const WEEK_MS = 7 * 24 * 60 * 60_000;

export const unfinishedVisit = (drafts: ConsultationDraft[], hidden: ReadonlySet<string>, now: number) =>
  drafts.find((d) => d.retained && d.voice && !hidden.has(d.id) && now - Date.parse(d.createdAt) < WEEK_MS) ?? null;

// `drafts` is newest first and belongs to the active profile. Rendered only after they load, so storage exists.
export function ResumeVisitCard({ drafts, onOpen }: { drafts: ConsultationDraft[]; onOpen: (id: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const [, setHidden] = useState(0);
  const [now] = useState(() => Date.now() + 60_000);
  const draft = unfinishedVisit(drafts, dismissed, now);
  if (!draft) return null;
  const done = () => {
    dismissed.add(draft.id);
    setHidden((n) => n + 1);
  };
  return (
    <section className="card glass-strong stack" aria-labelledby="resume-visit-heading">
      <h2 id="resume-visit-heading" className="section-heading">{t("consultation.resume.title")}</h2>
      <p className="hint">{sourceLabel(draft, t)} · {formatTime(draft.createdAt, locale)}</p>
      <div className="actions">
        <button type="button" className="button button-primary" onClick={() => onOpen(draft.id)}>{t("consultation.resume.open")}</button>
        <button type="button" className="button button-ghost" onClick={done}>{t("consultation.resume.later")}</button>
      </div>
    </section>
  );
}
