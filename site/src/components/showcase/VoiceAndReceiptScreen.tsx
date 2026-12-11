import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Mic, ShieldCheck } from "lucide-react";

export interface VoiceAndReceiptScreenProps {
  ayuListeningSvg: string;
}

type LangKey = "en" | "ml" | "hi";

interface LanguageSample {
  key: LangKey;
  label: string;
  nativeLabel: string;
  medicine: string;
  strength: string;
  schedule: string;
  beforeMed: string;
  medSpan: string;
  betweenMedAndStrength: string;
  strengthSpan: string;
  betweenStrengthAndSched: string;
  schedSpan: string;
  afterSched: string;
  scheduleFirst?: boolean;
}

const LANGUAGE_SAMPLES: Record<LangKey, LanguageSample> = {
  en: {
    key: "en",
    label: "English",
    nativeLabel: "English",
    medicine: "Metformin",
    strength: "500 mg",
    schedule: "After breakfast & dinner",
    beforeMed: "Continue ",
    medSpan: "Metformin",
    betweenMedAndStrength: " ",
    strengthSpan: "500 mg",
    betweenStrengthAndSched: ", ",
    schedSpan: "twice daily after breakfast and dinner",
    afterSched: ".",
  },
  ml: {
    key: "ml",
    label: "Malayalam",
    nativeLabel: "മലയാളം",
    medicine: "Metformin",
    strength: "500 mg",
    schedule: "After breakfast & dinner",
    beforeMed: "",
    schedSpan: "രാവിലെയും രാത്രിയും ഭക്ഷണത്തിന് ശേഷം",
    betweenStrengthAndSched: " ",
    medSpan: "Metformin",
    betweenMedAndStrength: " ",
    strengthSpan: "500 mg",
    afterSched: " തുടരുക.",
    scheduleFirst: true,
  },
  hi: {
    key: "hi",
    label: "Hindi",
    nativeLabel: "हिन्दी",
    medicine: "Metformin",
    strength: "500 mg",
    schedule: "After breakfast & dinner",
    beforeMed: "",
    schedSpan: "सुबह और रात खाने के बाद",
    betweenStrengthAndSched: " ",
    medSpan: "Metformin",
    betweenMedAndStrength: " ",
    strengthSpan: "500 mg",
    afterSched: " जारी रखें।",
    scheduleFirst: true,
  },
};

export function VoiceAndReceiptScreen({ ayuListeningSvg }: VoiceAndReceiptScreenProps) {
  const [lang, setLang] = useState<LangKey>("en");
  const [activeField, setActiveField] = useState<string>("medicine");

  const sample = LANGUAGE_SAMPLES[lang];

  const rows = [
    { id: "medicine", label: "Medicine", value: sample.medicine, verified: true },
    { id: "strength", label: "Strength", value: sample.strength, verified: true },
    { id: "schedule", label: "When to take", value: sample.schedule, verified: true },
    { id: "start", label: "Start date", value: "Not spoken · You pick this", verified: false },
  ];

  return (
    <section
      className="apple-band apple-band--porcelain chapter"
      id="voice"
      data-nav-tone="porcelain"
      aria-labelledby="voice-heading"
    >
      <div className="section-container">
        <header className="apple-section-head apple-section-head--center">
          <p className="apple-eyebrow">Try it yourself</p>
          <h2 id="voice-heading">Talk in your language. Check every word.</h2>
          <p className="apple-section-lede">
            Switch languages below, then hover or tap any row to see the exact spoken words behind
            it.
          </p>
        </header>

        <div className="lang-switcher" role="tablist" aria-label="Sample spoken language">
          {(["en", "ml", "hi"] as const).map((key) => {
            const item = LANGUAGE_SAMPLES[key];
            const active = lang === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`lang-pill ${active ? "is-active" : ""}`}
                onClick={() => setLang(key)}
              >
                {active && (
                  <motion.span
                    layoutId="voice-lang-pill"
                    className="lang-pill__bg"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="lang-pill__text">{item.nativeLabel}</span>
              </button>
            );
          })}
        </div>

        <div className="voice-demo-grid">
          <motion.div
            className="apple-card apple-card--soft voice-demo-card"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="voice-demo-card__top">
              <div className="ayu-circle">
                <img src={ayuListeningSvg} alt="" />
              </div>
              <div>
                <span className="voice-demo-card__tag">
                  <Mic size={13} aria-hidden="true" /> Spoken after clinic visit
                </span>
                <h3>Ayu listens at your pace</h3>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.blockquote
                key={lang}
                className="demo-quote"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                {sample.scheduleFirst ? (
                  <p>
                    &ldquo;
                    <mark data-lit={activeField === "schedule" ? "true" : undefined}>
                      {sample.schedSpan}
                    </mark>
                    {sample.betweenStrengthAndSched}
                    <mark data-lit={activeField === "medicine" ? "true" : undefined}>
                      {sample.medSpan}
                    </mark>
                    {sample.betweenMedAndStrength}
                    <mark data-lit={activeField === "strength" ? "true" : undefined}>
                      {sample.strengthSpan}
                    </mark>
                    {sample.afterSched}&rdquo;
                  </p>
                ) : (
                  <p>
                    &ldquo;{sample.beforeMed}
                    <mark data-lit={activeField === "medicine" ? "true" : undefined}>
                      {sample.medSpan}
                    </mark>
                    {sample.betweenMedAndStrength}
                    <mark data-lit={activeField === "strength" ? "true" : undefined}>
                      {sample.strengthSpan}
                    </mark>
                    {sample.betweenStrengthAndSched}
                    <mark data-lit={activeField === "schedule" ? "true" : undefined}>
                      {sample.schedSpan}
                    </mark>
                    {sample.afterSched}&rdquo;
                  </p>
                )}
              </motion.blockquote>
            </AnimatePresence>

            <ul className="plain-points">
              <li>Speak naturally, pause, or correct Ayu mid-sentence.</li>
              <li>Works with voice notes sent from family or clinic visits.</li>
              <li>Choice to keep voice handling on your phone or ask for extra help.</li>
            </ul>
          </motion.div>

          <motion.div
            className="apple-card apple-card--white receipt-demo-card"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="receipt-demo-card__head">
              <span>Care receipt preview</span>
              <small>Hover or tap any row</small>
            </div>

            <div className="receipt-rows" role="list">
              {rows.map((field) => {
                const isSelected = activeField === field.id;
                return (
                  <button
                    key={field.id}
                    type="button"
                    role="listitem"
                    className={`receipt-row ${!field.verified ? "receipt-row--amber" : ""} ${
                      isSelected ? "is-selected" : ""
                    }`}
                    onMouseEnter={() => setActiveField(field.id)}
                    onFocus={() => setActiveField(field.id)}
                    onClick={() => setActiveField(field.id)}
                  >
                    <span className="receipt-row__label">{field.label}</span>
                    <span className="receipt-row__val">{field.value}</span>
                    {field.verified ? (
                      <>
                        <span className="receipt-row__check" aria-hidden="true">
                          <Check size={14} strokeWidth={2.6} />
                        </span>
                        <span className="sr-only">Matched to spoken quote</span>
                      </>
                    ) : (
                      <span className="receipt-row__pending">You set</span>
                    )}
                  </button>
                );
              })}
            </div>

            <p className="receipt-foot">
              <ShieldCheck size={16} strokeWidth={2} aria-hidden="true" />
              <span>Anything the doctor did not mention stays blank until you choose it.</span>
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
