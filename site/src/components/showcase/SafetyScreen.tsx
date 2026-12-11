import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PhoneCall, Printer, QrCode, Share2 } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface SafetyScreenProps {
  ayuConcernedSvg: string;
}

const SOS_STEPS = [
  {
    id: 0,
    label: "1. Hold 2 sec",
    status: "Press and hold SOS for two seconds so it never triggers by mistake.",
    tag: "Intentional press",
    tagTone: "danger",
  },
  {
    id: 1,
    label: "2. 5 sec undo",
    status: "Five seconds to cancel before alerting your chosen family contacts.",
    tag: "5 sec safety window",
    tagTone: "amber",
  },
  {
    id: 2,
    label: "3. Card & Call 112",
    status: "Offline card opens with Call 112, 108, and Ayu reading key details aloud.",
    tag: "Works offline",
    tagTone: "ok",
  },
] as const;

export function SafetyScreen({ ayuConcernedSvg }: SafetyScreenProps) {
  const [step, setStep] = useState<number>(2);
  const current = SOS_STEPS[step] ?? SOS_STEPS[2];

  return (
    <section
      className="screen screen--dark chapter"
      id="safety"
      data-nav-tone="navy"
      aria-labelledby="safety-heading"
    >
      <div className="navy-ambient" aria-hidden="true" />

      <div className="screen__inner screen__inner--center">
        <header className="section-head section-head--center">
          <p className="eyebrow eyebrow--light">Emergency card &amp; SOS · Works offline</p>
          <h2 id="safety-heading">Ready when seconds count.</h2>
        </header>

        <div className="sos-stage">
          <div className="glass-seg glass-seg--dark" role="tablist" aria-label="SOS safety steps">
            {SOS_STEPS.map((item) => {
              const active = step === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStep(item.id)}
                  className={`glass-seg__btn ${active ? "is-active" : ""}`}
                >
                  {active && (
                    <motion.span
                      layoutId="sos-step-pill"
                      className="glass-seg__pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <span className="glass-seg__text">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="sos-caption-slot" aria-live="polite">
            <AnimatePresence mode="wait">
              <motion.p
                key={current.id}
                className="sos-caption"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <span className={`sos-badge sos-badge--${current.tagTone}`}>{current.tag}</span>
                <span>{current.status}</span>
              </motion.p>
            </AnimatePresence>
          </div>

          <GlassCard tone="dark" beam={true} className="medical-id-wrap" hoverLift={true}>
            <div className="medical-id-card">
              <div className="medical-id-card__head">
                <div>
                  <span className="medical-id-card__eyebrow">Emergency card · Saved on device</span>
                  <h3>Meera Nair ·&nbsp;72</h3>
                </div>
                <div className="medical-id-card__right">
                  <span className="medical-id-card__blood">
                    <span aria-hidden="true">O+</span>
                    <span className="sr-only">Blood group O positive</span>
                  </span>
                  <span className="medical-id-card__qr" aria-hidden="true" title="Offline QR card">
                    <QrCode size={20} strokeWidth={1.8} />
                  </span>
                </div>
              </div>

              <dl className="medical-id-card__grid">
                <div>
                  <dt>Allergies</dt>
                  <dd>Penicillin</dd>
                </div>
                <div>
                  <dt>Health notes</dt>
                  <dd>Type 2 diabetes, blood pressure</dd>
                </div>
                <div>
                  <dt>Current medicines</dt>
                  <dd>Metformin 500 mg · Amlodipine 5 mg</dd>
                </div>
                <div>
                  <dt>Print or share</dt>
                  <dd className="medical-id-card__outputs">
                    <Printer size={13} aria-hidden="true" /> Wallet card print ·{" "}
                    <Share2 size={13} aria-hidden="true" /> Share image
                  </dd>
                </div>
              </dl>

              <div className="medical-id-card__actions">
                <span className="em-chip em-chip--danger">
                  <PhoneCall size={13} aria-hidden="true" /> Call 112
                </span>
                <span className="em-chip em-chip--navy">Call 108</span>
                <span className="em-chip em-chip--soft">Message emergency contacts</span>
                <span className="em-chip em-chip--soft">Notify family circle</span>
              </div>

              <div className="medical-id-card__script">
                <img className="medical-id-card__ayu" src={ayuConcernedSvg} alt="" />
                <p>
                  <strong>Ayu reads aloud:</strong> &ldquo;Meera Nair, 72, blood group O positive,
                  allergic to Penicillin, takes Metformin and Amlodipine.&rdquo;
                </p>
              </div>
            </div>
          </GlassCard>

          <p className="sos-honesty">
            Tapping Call 112 opens your phone&apos;s dialer directly. Sva never replaces calling 112
            and cannot confirm that help is on the way.
          </p>
        </div>
      </div>
    </section>
  );
}
