"use client";

import { ExternalLink } from "lucide-react";
import { BLOOD_POINTERS, type BloodPointer } from "@/lib/blood/pointers";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/i18n/t";

const TEXT: Record<BloodPointer["id"], { title: MessageKey; body: MessageKey }> = {
  "pol-blood": { title: "blood.pointers.polBlood.title", body: "blood.pointers.polBlood.body" },
  eraktkosh: { title: "blood.pointers.eraktkosh.title", body: "blood.pointers.eraktkosh.body" },
  "pol-blood-report": { title: "blood.pointers.report.title", body: "blood.pointers.report.body" },
};

export function Pointers() {
  const { t, locale } = useI18n();
  return (
    <section className="card glass" aria-labelledby="blood-pointers">
      <h2 className="section-heading" id="blood-pointers">
        {t("blood.pointers.title")}
      </h2>
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {BLOOD_POINTERS.map((p) => {
          const x = TEXT[p.id];
          return (
            <li key={p.id}>
              <a href={p.url} target="_blank" rel="noopener noreferrer">
                <strong>{t(x.title)}</strong> <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
              </a>
              <p className="hint">{t(x.body)}</p>
              <p className="row-meta">
                {t("blood.pointers.outside")} · {t("blood.pointers.accessed", { date: formatDate(p.accessed, locale, "UTC") })}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
