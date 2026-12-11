import { useState } from "react";
import { motion } from "motion/react";
import { BellRing, CalendarCheck2, Check, FileScan, Sparkles } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface FeaturesBentoScreenProps {
  backdropSrc: string;
}

interface ReadingPoint {
  day: string;
  val: number;
  cx: number;
  cy: number;
}

const READINGS: readonly ReadingPoint[] = [
  { day: "Mon", val: 138, cx: 24, cy: 52 },
  { day: "Tue", val: 131, cx: 74, cy: 62 },
  { day: "Wed", val: 146, cx: 124, cy: 42 },
  { day: "Thu", val: 139, cx: 174, cy: 50 },
  { day: "Fri", val: 152, cx: 224, cy: 33 },
  { day: "Sat", val: 144, cx: 274, cy: 44 },
  { day: "Sun", val: 142, cx: 324, cy: 46 },
];

const ADHERENCE_DAYS: readonly ("taken" | "skipped" | "unreported")[] = [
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
  "taken",
];

export function FeaturesBentoScreen({ backdropSrc }: FeaturesBentoScreenProps) {
  const [takenToday, setTakenToday] = useState(false);
  const [activePoint, setActivePoint] = useState<number>(READINGS.length - 1);

  const selectedReading = READINGS[activePoint] ?? READINGS[READINGS.length - 1];

  return (
    <section
      className="screen screen--porcelain chapter"
      id="features"
      data-nav-tone="porcelain"
      aria-labelledby="features-heading"
    >
      <div className="stage-bg stage-bg--water" aria-hidden="true">
        <img src={backdropSrc} alt="" loading="lazy" />
        <div className="stage-bg__scrim stage-bg__scrim--water" />
      </div>

      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">Everyday care &amp; on-device records</p>
          <h2 id="features-heading">Doses, readings, documents. One calm hub.</h2>
        </header>

        <div className="bento-showcase">
          {/* Wide spotlight card: Today + 14-day adherence + Android exact reminders & refills */}
          <GlassCard tone="light" className="bento-card bento-card--wide" delay={0.04}>
            <div className="bento-card__top">
              <div className="bento-card__title-group">
                <BellRing size={16} strokeWidth={2} aria-hidden="true" />
                <span>Today, exact reminders &amp; 5-day refill nudges</span>
              </div>
              <span className="bento-card__meta">14-day log · Customizable layout</span>
            </div>

            <div className="today-row">
              <div className="today-dose-box">
                <div className="today-dose-box__info">
                  <span className="today-dose-box__slot">Morning · After breakfast</span>
                  <h3>Metformin 500 mg</h3>
                  <p>11 tablets on hand · Android exact alarm ready</p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setTakenToday((v) => !v)}
                  className={`dose-toggle ${takenToday ? "is-taken" : ""}`}
                >
                  {takenToday ? (
                    <>
                      <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                      <span>Reported taken</span>
                    </>
                  ) : (
                    <span>Mark taken</span>
                  )}
                </motion.button>
              </div>

              <div className="adherence-block">
                <div className="adherence-dots" role="list" aria-label="14-day self-reported dose history">
                  {ADHERENCE_DAYS.map((state, idx) => (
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
                <p className="adherence-caption">
                  Taken · Skipped · Not reported (never &ldquo;missed&rdquo; or graded)
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Tile 2: Unjudged readings with interactive hover points */}
          <GlassCard tone="light" className="bento-card" delay={0.09}>
            <div className="bento-card__top">
              <span className="bento-card__kicker">Your readings, unjudged</span>
              <span className="bento-card__meta">{selectedReading.day} · Fasting sugar</span>
            </div>

            <div className="reading-metric">
              <strong>{selectedReading.val}</strong>
              <span>mg/dL</span>
            </div>

            <svg
              className="reading-chart"
              viewBox="0 0 348 84"
              role="img"
              aria-label="Fasting blood sugar entries plotted without medical judgment"
            >
              <defs>
                <linearGradient id="readingFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#172B40" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#172B40" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M24 52 L74 62 L124 42 L174 50 L224 33 L274 44 L324 46 L324 78 L24 78 Z"
                fill="url(#readingFill)"
              />
              <polyline
                fill="none"
                stroke="#172B40"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="24,52 74,62 124,42 174,50 224,33 274,44 324,46"
              />
              {READINGS.map((pt, idx) => {
                const isActive = idx === activePoint;
                return (
                  <g
                    key={pt.day}
                    className="reading-dot-hit"
                    onMouseEnter={() => setActivePoint(idx)}
                    onClick={() => setActivePoint(idx)}
                  >
                    <circle cx={pt.cx} cy={pt.cy} r="14" fill="transparent" />
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={isActive ? 5.5 : 3.5}
                      fill={isActive ? "#E88AA3" : "#172B40"}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>
            <p className="bento-footnote">BP, sugar, temperature, weight, pulse, oxygen. No labels.</p>
          </GlassCard>

          {/* Tile 3: Document wallet, tiered OCR, bills & cited checklists */}
          <GlassCard tone="light" className="bento-card" delay={0.14}>
            <div className="bento-card__top">
              <div className="bento-card__title-group">
                <FileScan size={16} strokeWidth={2} aria-hidden="true" />
                <span>Document wallet &amp; OCR</span>
              </div>
              <span className="bento-card__meta">Stored on device</span>
            </div>

            <ul className="wallet-rows">
              <li>
                <span>Prescription photo</span>
                <strong>Tesseract / Azure OCR</strong>
              </li>
              <li>
                <span>Lab bills &amp; renewals</span>
                <em>Yearly totals by payer</em>
              </li>
              <li>
                <span>Admission &amp; claim checklists</span>
                <em>Matched to wallet</em>
              </li>
            </ul>
            <p className="bento-footnote">
              <CalendarCheck2 size={14} strokeWidth={2} aria-hidden="true" />
              <span>Pre-visit questions &amp; recaps prepared locally before your clinic visit.</span>
            </p>
          </GlassCard>
        </div>

        <p className="bento-bottom-note">
          <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
          <span>Every widget on Today can be reordered, hidden, or kept private on one phone.</span>
        </p>
      </div>
    </section>
  );
}
