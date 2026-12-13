"use client";

import { Check, HelpCircle, Plus } from "lucide-react";
import { useState } from "react";
import type { ExtractedQuestion } from "@/lib/consultation/extract";
import type { PreparedQuestion } from "@/lib/consultation/questions";
import { useT } from "@/lib/i18n/context";
import styles from "./AutofillReview.module.css";

type Props = {
  questions: ExtractedQuestion[];
  preparedQuestions: PreparedQuestion[];
  lang: string;
  onAdd: (text: string) => Promise<void>;
};

export function NextQuestionsList({ questions, preparedQuestions, lang, onAdd }: Props) {
  const t = useT();
  const [busyText, setBusyText] = useState<string | null>(null);
  const [error, setError] = useState(false);

  if (questions.length === 0) return null;

  const isAdded = (text: string) =>
    preparedQuestions.some((q) => q.text.trim().toLowerCase() === text.trim().toLowerCase());

  const handleAdd = async (text: string) => {
    if (busyText || isAdded(text)) return;
    setBusyText(text);
    setError(false);
    try {
      await onAdd(text);
    } catch {
      setError(true);
    } finally {
      setBusyText(null);
    }
  };

  return (
    <section className={styles.subSection} aria-labelledby="autofill-questions-heading">
      <div className="visit-icon-label">
        <HelpCircle size={18} strokeWidth={1.75} aria-hidden="true" />
        <h3 id="autofill-questions-heading" className="section-heading">
          {t("autofillReview.questions.title")}
        </h3>
      </div>
      <ul className="rows">
        {questions.map((q) => {
          const added = isAdded(q.text);
          return (
            <li key={`${q.segmentId}:${q.text}`} className={added ? "row visit-verified" : "row"}>
              <span lang={lang}>{q.text}</span>
              <div className="actions">
                {added ? (
                  <span className="state state-ready">
                    <Check size={15} strokeWidth={2} aria-hidden="true" /> {t("autofillReview.questions.added")}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="button"
                    disabled={busyText !== null}
                    onClick={() => void handleAdd(q.text)}
                  >
                    <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                    {t("autofillReview.questions.add")}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="hint" role="alert">
          {t("autofillReview.questions.addFailed")}
        </p>
      )}
    </section>
  );
}
