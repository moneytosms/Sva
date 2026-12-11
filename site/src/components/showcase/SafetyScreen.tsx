import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PhoneCall, Printer, QrCode, Share2 } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface SafetyScreenProps {
  backdropSrc: string;
  ayuConcernedSvg: string;
}

const SOS_STEPS = [
  {
    id: 0,
    label: "1. Hold 2 s",
    status: "Press and hold SOS for 2 seconds to prevent accidental taps.",
    tag: "Intentional trigger",
    tagTone: "danger",
  },
  {
    id: 1,
    label: "2. 5 s cancel",
    status: "Cancel within 5 seconds before family push, Telegram, or Android SMS send.",
    tag: "5 s safety window",
    tagTone: "amber",
  },
  {
    id: 2,
    label: "3. Card & 112",
    status: "Full-screen offline card opens with Call 112, 108, and Ayu's spoken context script.",
    tag: "Offline ready",
    tagTone: "ok",
  },
] as const;

export function SafetyScreen({ backdropSrc, ayuConcernedSvg }: SafetyScreenProps) {
  const [step, setStep] = useState<number>(2);
  const current = SOS_STEPS[step] ?? SOS_STEPS[2];

  return (
    <section
      className="screen screen--dark chapter"
      id="safety"
      data-nav-tone="navy"
      aria-labelledby="safety-heading"
    >
      <div className="stage-bg" aria-hidden="true">
        <img src={backdropSrc} alt="" loading="lazy" />
        <div className="stage-bg__scrim stage-bg__scrim--dark" />
      </div>

      <div className="screen__inner screen__inner--center">
        <header className="section-head section-head--center">
          <p className="eyebrow eyebrow--light">Emergency card &amp; SOS · Works without an account</p>
          <h2 id="safety-heading">Ready offline when seconds count.</h2>
        </header>

        <div className="sos-stage">
          <div className="glass-seg glass-seg--dark" role="tablist" aria-label="SOS flow steps">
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

          <GlassCard tone="dark" className="medical-id-wrap" hoverLift={true}>
            <div className="medical-id-card">
              <div className="medical-id-card__head">
                <div>
                  <span className="medical-id-card__eyebrow">Emergency card · Offline UTF-8 QR</span>
                  <h3>Meera Nair · 72</h3>
                </div>
                <div className="medical-id-card__right">
                  <span className="medical-id-card__blood" aria-label="Blood group O positive">
                    O+
                  </span>
                  <span className="medical-id-card__qr" aria-hidden="true" title="Offline QR code">
                    <QrCode size={22} strokeWidth={1.8} />
                  </span>
                </div>
              </div>

              <dl className="medical-id-card__grid">
                <div>
                  <dt>Allergies</dt>
                  <dd>Penicillin</dd>
                </div>
                <div>
                  <dt>Conditions</dt>
                  <dd>Type 2 diabetes, hypertension</dd>
                </div>
                <div>
                  <dt>Active medicines</dt>
                  <dd>Metformin 500 mg · Amlodipine 5 mg</dd>
                </div>
                <div>
                  <dt>Outputs &amp; print</dt>
                  <dd className="medical-id-card__outputs">
                    <Printer size={13} aria-hidden="true" /> A6 / wallet print ·{" "}
                    <Share2 size={13} aria-hidden="true" /> PNG &amp; PDF
                  </dd>
                </div>
              </dl>

              <div className="medical-id-card__actions">
                <span className="em-chip em-chip--danger">
                  <PhoneCall size={13} aria-hidden="true" /> Call 112
                </span>
                <span className="em-chip em-chip--navy">Call 108</span>
                <span className="em-chip em-chip--soft">SMS &amp; WhatsApp contacts</span>
                <span className="em-chip em-chip--soft">Caregiver alert (signed in)</span>
              </div>

              <div className="medical-id-card__script">
                <div
                  className="medical-id-card__ayu"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: ayuConcernedSvg }}
                />
                <p>
                  <strong>Ayu reads aloud:</strong> &ldquo;Meera Nair, 72, blood group O positive,
                  allergic to Penicillin, takes Metformin and Amlodipine.&rdquo;
                </p>
              </div>
            </div>
          </GlassCard>

          <p className="sos-honesty">
            Opens your phone dialer. Sva cannot trigger your phone&apos;s built-in SOS mode or
            confirm that help is on the way.
          </p>
        </div>
      </div>
    </section>
  );
}
