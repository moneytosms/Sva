import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, Check, Mic, ShieldCheck } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface CareBentoSectionProps {
  ayuListeningSvg: string;
}

type LangKey = "en" | "ml" | "hi";
type MetricKey = "sugar" | "bp";

interface LanguageSample {
  key: LangKey;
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

const READINGS = [
  { day: "Mon", sugar: 138, sugarY: 50, bpLabel: "126/80", bpY: 54, cx: 24 },
  { day: "Tue", sugar: 131, sugarY: 60, bpLabel: "124/78", bpY: 60, cx: 74 },
  { day: "Wed", sugar: 146, sugarY: 38, bpLabel: "132/84", bpY: 40, cx: 124 },
  { day: "Thu", sugar: 139, sugarY: 47, bpLabel: "128/82", bpY: 48, cx: 174 },
  { day: "Fri", sugar: 152, sugarY: 30, bpLabel: "134/86", bpY: 34, cx: 224 },
  { day: "Sat", sugar: 144, sugarY: 41, bpLabel: "130/80", bpY: 44, cx: 274 },
  { day: "Sun", sugar: 142, sugarY: 44, bpLabel: "128/82", bpY: 48, cx: 324 },
] as const;

const INITIAL_HISTORY: readonly ("taken" | "skipped" | "unreported")[] = [
  "taken",
  "taken",
  "taken",
  "unreported",
  "taken",
  "taken",
  "skipped",
  "taken",
  "taken",
  "taken",
  "taken",
  "unreported",
  "taken",
  "unreported",
];

export function CareBentoSection({ ayuListeningSvg }: CareBentoSectionProps) {
  const [lang, setLang] = useState<LangKey>("en");
  const [activeField, setActiveField] = useState<string>("medicine");
  const [takenToday, setTakenToday] = useState(false);
  const [metric, setMetric] = useState<MetricKey>("sugar");
  const [activePoint, setActivePoint] = useState<number>(READINGS.length - 1);

  const sample = LANGUAGE_SAMPLES[lang];
  const selected = READINGS[activePoint] ?? READINGS[READINGS.length - 1];

  const rows = [
    { id: "medicine", label: "Medicine", value: sample.medicine, verified: true },
    { id: "strength", label: "Strength", value: sample.strength, verified: true },
    { id: "schedule", label: "Timing", value: sample.schedule, verified: true },
    { id: "start", label: "Start date", value: "Not spoken · You pick", verified: false },
  ];

  const history = INITIAL_HISTORY.map((state, idx) =>
    idx === INITIAL_HISTORY.length - 1 ? (takenToday ? "taken" : "unreported") : state,
  );

  const pointsAttr = READINGS.map((pt) => `${pt.cx},${metric === "sugar" ? pt.sugarY : pt.bpY}`).join(
    " ",
  );
  const areaPath = `M${READINGS.map((pt) => `${pt.cx} ${metric === "sugar" ? pt.sugarY : pt.bpY}`).join(" L")} L324 76 L24 76 Z`;

  return (
    <section
      className="screen screen--porcelain-soft chapter"
      id="features"
      data-nav-tone="porcelain"
      aria-labelledby="features-heading"
    >
      <div className="porcelain-ambient porcelain-ambient--alt" aria-hidden="true" />

      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">Try the everyday features</p>
          <h2 id="features-heading">Voice receipts, doses, readings. All bite-sized.</h2>
        </header>

        <div className="bento-grid">
          {/* Wide Spotlight Bento Card: Multilingual Voice + Care Receipt */}
          <GlassCard tone="light" beam={true} className="bento-card bento-card--wide">
            <div className="bento-card__top">
              <div className="bento-card__title-group">
                <span className="bento-ayu-dot">
                  <img src={ayuListeningSvg} alt="" />
                </span>
                <span>
                  <Mic size={14} aria-hidden="true" /> Switch language, then hover or tap a row
                </span>
              </div>

              <div className="mini-seg" role="tablist" aria-label="Sample spoken language">
                {(["en", "ml", "hi"] as const).map((key) => {
                  const active = lang === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`mini-seg__btn ${active ? "is-active" : ""}`}
                      onClick={() => setLang(key)}
                    >
                      {LANGUAGE_SAMPLES[key].nativeLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bento-receipt-split">
              <div className="bento-quote-col">
                <AnimatePresence mode="wait">
                  <motion.blockquote
                    key={lang}
                    className="receipt-quote"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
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
                <p className="receipt-foot">
                  <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
                  <span>Unspoken fields stay blank until you set them.</span>
                </p>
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
                        <span className="receipt-row__check" aria-hidden="true">
                          <Check size={13} strokeWidth={2.6} />
                        </span>
                      ) : (
                        <span className="receipt-row__pending">You pick</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </GlassCard>

          {/* Bottom-Left Bento Card: Today + 14-day log */}
          <GlassCard tone="light" className="bento-card">
            <div className="bento-card__top">
              <span className="bento-card__title-group">
                <BellRing size={15} strokeWidth={2} aria-hidden="true" /> Today&apos;s medicines
              </span>
              <span className="bento-card__meta">14-day log</span>
            </div>

            <div className="today-dose-box">
              <div>
                <span className="today-dose-box__slot">Morning · After breakfast</span>
                <h3>Metformin 500 mg</h3>
                <p>11 tablets left · 5-day refill heads-up</p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => setTakenToday((v) => !v)}
                className={`dose-toggle ${takenToday ? "is-taken" : ""}`}
              >
                {takenToday ? (
                  <>
                    <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                    <span>Reported taken</span>
                  </>
                ) : (
                  <span>Mark taken</span>
                )}
              </motion.button>
            </div>

            <div className="adherence-block">
              <div className="adherence-dots" role="list" aria-label="14-day self-reported dose log">
                {history.map((state, idx) => (
                  <span
                    key={idx}
                    role="listitem"
                    className={`adh-dot adh-dot--${state}`}
                    title={`Day ${idx + 1}: ${state === "unreported" ? "not reported" : state}`}
                  >
                    {state === "taken" ? "T" : state === "skipped" ? "S" : "·"}
                  </span>
                ))}
              </div>
              <p className="bento-footnote">
                Taken · Skipped · Not reported. Never scored or called &ldquo;missed.&rdquo;
              </p>
            </div>
          </GlassCard>

          {/* Bottom-Right Bento Card: Personal Readings */}
          <GlassCard tone="light" className="bento-card">
            <div className="bento-card__top">
              <span className="bento-card__title-group">Personal readings</span>
              <div className="mini-seg" role="tablist" aria-label="Reading type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={metric === "sugar"}
                  className={`mini-seg__btn ${metric === "sugar" ? "is-active" : ""}`}
                  onClick={() => setMetric("sugar")}
                >
                  Sugar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={metric === "bp"}
                  className={`mini-seg__btn ${metric === "bp" ? "is-active" : ""}`}
                  onClick={() => setMetric("bp")}
                >
                  BP
                </button>
              </div>
            </div>

            <div className="reading-metric">
              <strong>{metric === "sugar" ? selected.sugar : selected.bpLabel}</strong>
              <span>
                {metric === "sugar" ? "mg/dL" : "mmHg"} · {selected.day}
              </span>
            </div>

            <svg
              className="reading-chart"
              viewBox="0 0 348 80"
              role="img"
              aria-label="Weekly personal readings shown without medical judgment"
            >
              <defs>
                <linearGradient id="readingFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#172B40" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#172B40" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#readingFill)" />
              <polyline
                fill="none"
                stroke="#172B40"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={pointsAttr}
              />
              {READINGS.map((pt, idx) => {
                const isActive = idx === activePoint;
                const cy = metric === "sugar" ? pt.sugarY : pt.bpY;
                return (
                  <g
                    key={pt.day}
                    className="reading-dot-hit"
                    onMouseEnter={() => setActivePoint(idx)}
                    onClick={() => setActivePoint(idx)}
                  >
                    <circle cx={pt.cx} cy={cy} r="14" fill="transparent" />
                    <circle
                      cx={pt.cx}
                      cy={cy}
                      r={isActive ? 5 : 3.4}
                      fill={isActive ? "#E88AA3" : "#172B40"}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>

            <p className="bento-footnote">
              Plain numbers ready for your doctor visit. Zero red or green labels.
            </p>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
