import { useState } from "react";
import { motion } from "motion/react";
import { BellRing, Check } from "lucide-react";

type MetricKey = "sugar" | "bp";

interface ReadingPoint {
  day: string;
  sugar: number;
  sugarY: number;
  bpLabel: string;
  bpSys: number;
  bpY: number;
  cx: number;
}

const READINGS: readonly ReadingPoint[] = [
  { day: "Mon", sugar: 138, sugarY: 54, bpLabel: "126/80", bpSys: 126, bpY: 56, cx: 24 },
  { day: "Tue", sugar: 131, sugarY: 64, bpLabel: "124/78", bpSys: 124, bpY: 62, cx: 74 },
  { day: "Wed", sugar: 146, sugarY: 42, bpLabel: "132/84", bpSys: 132, bpY: 44, cx: 124 },
  { day: "Thu", sugar: 139, sugarY: 51, bpLabel: "128/82", bpSys: 128, bpY: 52, cx: 174 },
  { day: "Fri", sugar: 152, sugarY: 34, bpLabel: "134/86", bpSys: 134, bpY: 38, cx: 224 },
  { day: "Sat", sugar: 144, sugarY: 45, bpLabel: "130/80", bpSys: 130, bpY: 48, cx: 274 },
  { day: "Sun", sugar: 142, sugarY: 48, bpLabel: "128/82", bpSys: 128, bpY: 52, cx: 324 },
];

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

export function DailyCareScreen() {
  const [takenToday, setTakenToday] = useState(false);
  const [metric, setMetric] = useState<MetricKey>("sugar");
  const [activePoint, setActivePoint] = useState<number>(READINGS.length - 1);

  const selected = READINGS[activePoint] ?? READINGS[READINGS.length - 1];

  const history = INITIAL_HISTORY.map((state, idx) =>
    idx === INITIAL_HISTORY.length - 1 ? (takenToday ? "taken" : "unreported") : state,
  );

  const pointsAttr = READINGS.map((pt) => `${pt.cx},${metric === "sugar" ? pt.sugarY : pt.bpY}`).join(
    " ",
  );
  const areaPath = `M${READINGS.map((pt) => `${pt.cx} ${metric === "sugar" ? pt.sugarY : pt.bpY}`).join(" L")} L324 80 L24 80 Z`;

  return (
    <section
      className="apple-band apple-band--white chapter"
      id="daily-care"
      data-nav-tone="porcelain"
      aria-labelledby="daily-care-heading"
    >
      <div className="section-container">
        <header className="apple-section-head apple-section-head--center">
          <p className="apple-eyebrow">Everyday care</p>
          <h2 id="daily-care-heading">Doses and readings, kept calm and honest.</h2>
          <p className="apple-section-lede">
            Tap to log today&apos;s dose or check a week of readings. Sva records what happened
            without grading or medical labels.
          </p>
        </header>

        <div className="care-split-grid">
          <motion.div
            className="apple-card apple-card--porcelain care-card"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="care-card__head">
              <span className="care-card__kicker">
                <BellRing size={15} strokeWidth={2} aria-hidden="true" /> Today&apos;s medicines
              </span>
              <span className="care-card__meta">14-day care log</span>
            </div>

            <div className="today-dose-tile">
              <div>
                <span className="today-dose-tile__slot">Morning · After breakfast</span>
                <h3>Metformin 500 mg</h3>
                <p>11 tablets on hand · Refill reminder ready 5 days early</p>
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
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
              <p className="adherence-caption">
                Taken · Skipped · Not reported. Never scored, never called &ldquo;missed.&rdquo;
              </p>
            </div>
          </motion.div>

          <motion.div
            className="apple-card apple-card--porcelain care-card"
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="care-card__head">
              <span className="care-card__kicker">Personal readings</span>
              <div className="metric-switch" role="tablist" aria-label="Reading type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={metric === "sugar"}
                  className={metric === "sugar" ? "is-active" : ""}
                  onClick={() => setMetric("sugar")}
                >
                  Sugar
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={metric === "bp"}
                  className={metric === "bp" ? "is-active" : ""}
                  onClick={() => setMetric("bp")}
                >
                  Blood pressure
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
              viewBox="0 0 348 86"
              role="img"
              aria-label="Weekly personal readings shown without medical labels"
            >
              <defs>
                <linearGradient id="appleReadingFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#172B40" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#172B40" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={areaPath} fill="url(#appleReadingFill)" />
              <polyline
                fill="none"
                stroke="#172B40"
                strokeWidth="2.4"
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
                      r={isActive ? 5.5 : 3.5}
                      fill={isActive ? "#E88AA3" : "#172B40"}
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>

            <p className="care-card__foot">
              Hover or tap any day. Track sugar, BP, weight, temperature, pulse, or oxygen in plain
              numbers for your next doctor visit.
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
