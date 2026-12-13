"use client";

import { MessageSquareQuote } from "lucide-react";
import type { AdviceItem } from "@/lib/consultation/extract";
import { useT } from "@/lib/i18n/context";
import styles from "./AutofillReview.module.css";

type Props = {
  advice: AdviceItem[];
  lang: string;
};

export function AdviceList({ advice, lang }: Props) {
  const t = useT();
  if (advice.length === 0) return null;

  return (
    <section className={styles.subSection} aria-labelledby="autofill-advice-heading">
      <div className="visit-icon-label">
        <MessageSquareQuote size={18} strokeWidth={1.75} aria-hidden="true" />
        <h3 id="autofill-advice-heading" className="section-heading">
          {t("autofillReview.advice.title")}
        </h3>
      </div>
      <p className="hint">{t("autofillReview.advice.hint")}</p>
      <ul className="rows">
        {advice.map((item) => (
          <li key={`${item.segmentId}:${item.quote}`} className="row">
            <q className="evidence-quote" lang={lang}>
              {item.quote}
            </q>
          </li>
        ))}
      </ul>
    </section>
  );
}
