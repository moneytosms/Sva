import { type AnswerLocale, PANEL } from "@/lib/ayu/answers.i18n";

// The #25 emergency message, same text and action as RecordSymptom, in the
// answer locale (#32). Shown in place of everything else; nothing is saved and
// no question is asked.
export function UrgentHelp({ onBack, locale = "en-IN" }: { onBack: () => void; locale?: AnswerLocale }) {
  const p = PANEL[locale];
  return (
    <div className="urgent" role="alert" lang={locale}>
      <p className="urgent-message">{p.urgentMessage}</p>
      <p>
        <a className="button button-danger" href="tel:112">
          {p.urgentCall}
        </a>
      </p>
      <p className="hint">
        {p.urgentDisclaimer} {p.nothingSaved}
      </p>
      <button type="button" className="link-button" onClick={onBack}>
        {p.back}
      </button>
    </div>
  );
}
