import { useState } from "react";
import { motion } from "motion/react";
import { Check, FileAudio, Mic, ShieldCheck, Waves } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface VoiceAndReceiptScreenProps {
  backdropSrc: string;
  ayuListeningSvg: string;
}

interface ReceiptField {
  id: string;
  label: string;
  value: string;
  quote: string;
  verified: boolean;
}

const RECEIPT_FIELDS: readonly ReceiptField[] = [
  {
    id: "medicine",
    label: "Medicine",
    value: "Metformin",
    quote: "Metformin",
    verified: true,
  },
  {
    id: "strength",
    label: "Strength",
    value: "500 mg",
    quote: "500 mg",
    verified: true,
  },
  {
    id: "schedule",
    label: "Schedule",
    value: "After breakfast & dinner",
    quote: "twice daily after breakfast and dinner",
    verified: true,
  },
  {
    id: "start",
    label: "Start date",
    value: "Not spoken · You set this",
    quote: "",
    verified: false,
  },
];

export function VoiceAndReceiptScreen({
  backdropSrc,
  ayuListeningSvg,
}: VoiceAndReceiptScreenProps) {
  const [activeField, setActiveField] = useState<string>("medicine");

  return (
    <section
      className="screen screen--light chapter"
      id="voice"
      data-nav-tone="porcelain"
      aria-labelledby="voice-heading"
    >
      <div className="stage-bg" aria-hidden="true">
        <img src={backdropSrc} alt="" loading="lazy" />
        <div className="stage-bg__scrim stage-bg__scrim--morning" />
      </div>

      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">Voice companion &amp; verified care plans</p>
          <h2 id="voice-heading">Talk to Ayu. Verify every word.</h2>
          <p className="section-lede">
            Hands-free voice in Malayalam, Hindi, and English. Every instruction waits for your check.
          </p>
        </header>

        <div className="split-glass-grid">
          <GlassCard tone="light" className="voice-card" delay={0.04}>
            <div className="voice-card__orb-row">
              <motion.div
                className="ayu-glass-orb"
                whileHover={{ scale: 1.05 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
              >
                <span className="ayu-glass-orb__ring" aria-hidden="true" />
                <img className="ayu-glass-orb__svg" src={ayuListeningSvg} alt="" />
              </motion.div>

              <div className="voice-card__intro">
                <h3>Ayu listens on your turn</h3>
                <p>
                  No forms required. Speak naturally, interrupt mid-sentence, or drop a voice note.
                </p>
              </div>
            </div>

            <ul className="cap-list">
              <li className="cap-list__item">
                <span className="cap-list__icon" aria-hidden="true">
                  <Mic size={16} strokeWidth={2} />
                </span>
                <div>
                  <strong>Hands-free Silero VAD &amp; barge-in</strong>
                  <span>Mic opens only when visible. Stop or interrupt Ayu any time.</span>
                </div>
              </li>
              <li className="cap-list__item">
                <span className="cap-list__icon" aria-hidden="true">
                  <Waves size={16} strokeWidth={2} />
                </span>
                <div>
                  <strong>Local Piper voices + consented cloud</strong>
                  <span>On-device &amp; Sva server speech first; Sarvam or Azure only with consent.</span>
                </div>
              </li>
              <li className="cap-list__item">
                <span className="cap-list__icon" aria-hidden="true">
                  <FileAudio size={16} strokeWidth={2} />
                </span>
                <div>
                  <strong>Voice-note &amp; audio inbox</strong>
                  <span>Record or upload up to 20 MB, transcribe, and route with confirmation.</span>
                </div>
              </li>
            </ul>
          </GlassCard>

          <GlassCard tone="light" className="receipt-card" delay={0.1}>
            <div className="receipt-card__head">
              <span className="receipt-card__kicker">Interactive care receipt</span>
              <span className="receipt-card__hint">Hover or tap a row</span>
            </div>

            <blockquote className="receipt-quote">
              <p>
                &ldquo;Continue{" "}
                <mark data-lit={activeField === "medicine" ? "true" : undefined}>Metformin</mark>{" "}
                <mark data-lit={activeField === "strength" ? "true" : undefined}>500 mg</mark>,{" "}
                <mark data-lit={activeField === "schedule" ? "true" : undefined}>
                  twice daily after breakfast and dinner
                </mark>
                .&rdquo;
              </p>
            </blockquote>

            <div className="receipt-rows" role="list">
              {RECEIPT_FIELDS.map((field) => {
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
                        <span className="sr-only">Verified against quote</span>
                      </>
                    ) : (
                      <span className="receipt-row__pending">Review</span>
                    )}
                  </button>
                );
              })}
            </div>

            <p className="receipt-foot">
              <ShieldCheck size={15} strokeWidth={2} aria-hidden="true" />
              <span>Unknown fields stay blank. Model confidence is never verification.</span>
            </p>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
