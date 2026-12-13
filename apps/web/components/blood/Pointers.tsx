"use client";

import { ExternalLink } from "lucide-react";
import { BLOOD_POINTERS, type BloodPointer } from "@/lib/blood/pointers";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";

const TEXT: Record<BloodPointer["id"], { title: MessageKey; body: MessageKey }> = {
  "pol-blood": { title: "blood.pointers.polBlood.title", body: "blood.pointers.polBlood.body" },
  eraktkosh: { title: "blood.pointers.eraktkosh.title", body: "blood.pointers.eraktkosh.body" },
  "pol-blood-report": { title: "blood.pointers.report.title", body: "blood.pointers.report.body" },
};

// BloodPointer.accessed stays in code (review trail); it is not shown to the user.
export function Pointers() {
  const t = useT();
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
              <a href={p.url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "6px", minHeight: "44px" }}>
                <strong>{t(x.title)}</strong> <ExternalLink size={14} strokeWidth={1.75} role="img" aria-label={t("blood.pointers.outside")} />
              </a>
              <p className="hint">{t(x.body)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
