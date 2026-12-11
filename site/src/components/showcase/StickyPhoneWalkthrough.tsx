import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, HeartHandshake, Mic, ShieldCheck } from "lucide-react";

export interface StickyPhoneWalkthroughProps {
  ayuListeningSvg: string;
  ayuHappySvg: string;
}

interface StoryBeat {
  id: string;
  kicker: string;
  title: string;
  body: string;
  caption: string;
}

const STORY_BEATS: readonly StoryBeat[] = [
  {
    id: "listen",
    kicker: "01 · Speak naturally",
    title: "Capture what the doctor actually said.",
    body: "Clinics move fast. Record a visit with consent, or talk to Ayu on the ride home in Malayalam, Hindi, or English. No tiny forms to type.",
    caption: "Ayu listens in your language",
  },
  {
    id: "verify",
    kicker: "02 · Confirm together",
    title: "Every line stays tied to the real words.",
    body: "Ayu drafts a clean list of medicines and timings, always linked to what was spoken or photographed. If a detail was not mentioned, it stays blank until you set it.",
    caption: "You check each detail before saving",
  },
  {
    id: "follow",
    kicker: "03 · Calm daily rhythm",
    title: "Clear reminders, five days before strips run out.",
    body: "Morning, afternoon, and night doses appear in plain order on Today, with gentle refill reminders before a strip finishes.",
    caption: "One calm sheet for the whole day",
  },
  {
    id: "family",
    kicker: "04 · Connected care",
    title: "Reassurance for family, wherever they live.",
    body: "Share only today's simple dose summary with a daughter, son, or caregiver. Get helpful check-ins on WhatsApp and Telegram, and turn sharing off anytime.",
    caption: "Shared only with people you choose",
  },
];

export function StickyPhoneWalkthrough({
  ayuListeningSvg,
  ayuHappySvg,
}: StickyPhoneWalkthroughProps) {
  const [activeBeat, setActiveBeat] = useState<number>(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const nodes = stepRefs.current.filter((n): n is HTMLElement => n !== null);
    if (!nodes.length) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.stepIndex ?? 0);
            if (!Number.isNaN(idx)) setActiveBeat(idx);
          }
        }
      },
      { rootMargin: "-38% 0px -42% 0px", threshold: 0.05 },
    );

    nodes.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, []);

  const currentBeat = STORY_BEATS[activeBeat] ?? STORY_BEATS[0];

  return (
    <section
      className="walkthrough chapter"
      id="how-it-works"
      data-nav-tone="porcelain"
      aria-labelledby="walkthrough-heading"
    >
      <div className="section-container">
        <header className="apple-section-head apple-section-head--center">
          <p className="apple-eyebrow">From clinic visit to daily calm</p>
          <h2 id="walkthrough-heading">Four quiet steps. Built for real families.</h2>
        </header>

        <div className="walkthrough-grid">
          <div className="walkthrough-steps">
            {STORY_BEATS.map((beat, idx) => {
              const isCurrent = activeBeat === idx;
              return (
                <article
                  key={beat.id}
                  ref={(el) => {
                    stepRefs.current[idx] = el;
                  }}
                  data-step-index={idx}
                  className={`walkthrough-step ${isCurrent ? "is-current" : ""}`}
                >
                  <button
                    type="button"
                    className="walkthrough-step__trigger"
                    onClick={() => setActiveBeat(idx)}
                    aria-pressed={isCurrent}
                  >
                    <span className="walkthrough-step__kicker">{beat.kicker}</span>
                    <h3>{beat.title}</h3>
                    <p>{beat.body}</p>
                  </button>
                </article>
              );
            })}
          </div>

          <div className="walkthrough-stage-col">
            <div className="walkthrough-sticky">
              <div className="phone-frame" aria-live="polite">
                <div className="phone-frame__island" aria-hidden="true" />

                <div className="phone-frame__topbar">
                  <span className="phone-frame__brand">
                    sva<span>.</span>
                  </span>
                  <span className="phone-frame__profile">Amma · Meera</span>
                </div>

                <div className="phone-frame__screen">
                  <AnimatePresence mode="wait">
                    {activeBeat === 0 && (
                      <motion.div
                        key="screen-listen"
                        className="phone-screen"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -14 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="phone-ayu-hero">
                          <img src={ayuListeningSvg} alt="" className="phone-ayu-hero__img" />
                          <span className="phone-pill phone-pill--pink">
                            <Mic size={12} aria-hidden="true" /> Listening in Malayalam &amp; English
                          </span>
                        </div>
                        <div className="phone-quote-box">
                          <span className="phone-quote-box__label">Heard just now</span>
                          <p>
                            &ldquo;Continue Metformin 500 mg twice daily after breakfast and
                            dinner.&rdquo;
                          </p>
                        </div>
                        <div className="phone-hint-row">
                          <span>Pause or speak over Ayu anytime</span>
                        </div>
                      </motion.div>
                    )}

                    {activeBeat === 1 && (
                      <motion.div
                        key="screen-verify"
                        className="phone-screen"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -14 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="phone-screen__head">
                          <span className="phone-pill phone-pill--amber">Waiting for your check</span>
                          <h4>Check care plan</h4>
                        </div>
                        <div className="phone-check-list">
                          <div className="phone-check-row is-ok">
                            <div>
                              <small>Medicine</small>
                              <strong>Metformin 500 mg</strong>
                            </div>
                            <span className="phone-check-badge">
                              <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                            </span>
                          </div>
                          <div className="phone-check-row is-ok">
                            <div>
                              <small>Timing</small>
                              <strong>After breakfast &amp; dinner</strong>
                            </div>
                            <span className="phone-check-badge">
                              <Check size={12} strokeWidth={2.6} aria-hidden="true" />
                            </span>
                          </div>
                          <div className="phone-check-row is-blank">
                            <div>
                              <small>Start date</small>
                              <strong>Not spoken · Tap to set</strong>
                            </div>
                            <span className="phone-check-set">Set</span>
                          </div>
                        </div>
                        <div className="phone-trust-foot">
                          <ShieldCheck size={14} aria-hidden="true" />
                          <span>Nothing is saved until you confirm</span>
                        </div>
                      </motion.div>
                    )}

                    {activeBeat === 2 && (
                      <motion.div
                        key="screen-follow"
                        className="phone-screen"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -14 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="phone-screen__head">
                          <span className="phone-pill phone-pill--navy">Today · Friday</span>
                          <h4>Morning medicines</h4>
                        </div>
                        <div className="phone-dose-card">
                          <div className="phone-dose-card__meta">
                            <span>After breakfast · 8:30 am</span>
                            <strong>Metformin 500 mg</strong>
                            <small>10 tablets remaining</small>
                          </div>
                          <span className="phone-dose-btn">
                            <Check size={13} strokeWidth={2.5} aria-hidden="true" /> Taken
                          </span>
                        </div>
                        <div className="phone-refill-banner">
                          <Bell size={14} aria-hidden="true" />
                          <span>5-day refill heads-up: Amlodipine strip running low</span>
                        </div>
                      </motion.div>
                    )}

                    {activeBeat === 3 && (
                      <motion.div
                        key="screen-family"
                        className="phone-screen"
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -14 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      >
                        <div className="phone-screen__head">
                          <span className="phone-pill phone-pill--navy">
                            <HeartHandshake size={12} aria-hidden="true" /> Care circle
                          </span>
                          <h4>Shared with Priya</h4>
                        </div>
                        <div className="phone-family-card">
                          <div className="phone-family-card__top">
                            <img src={ayuHappySvg} alt="" className="phone-family-card__ayu" />
                            <div>
                              <strong>Amma · Meera Nair</strong>
                              <small>Updated 10 minutes ago</small>
                            </div>
                          </div>
                          <p className="phone-family-card__status">
                            2 of 3 doses reported taken today. Evening dose still open.
                          </p>
                        </div>
                        <div className="phone-chat-note">
                          <span>Daily check-in sent on WhatsApp &amp; Telegram</span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="phone-frame__dots" role="tablist" aria-label="Walkthrough steps">
                  {STORY_BEATS.map((beat, idx) => (
                    <button
                      key={beat.id}
                      type="button"
                      role="tab"
                      aria-selected={activeBeat === idx}
                      aria-label={`Step ${idx + 1}: ${beat.caption}`}
                      className={`phone-dot ${activeBeat === idx ? "is-active" : ""}`}
                      onClick={() => setActiveBeat(idx)}
                    />
                  ))}
                </div>
              </div>
              <p className="walkthrough-caption">{currentBeat.caption}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
