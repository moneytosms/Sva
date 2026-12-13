import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, Check, HeartHandshake, Mic, ShieldCheck } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface FeatureTabsSectionProps {
  ayuListeningSvg: string;
  ayuHappySvg: string;
}

interface FeatureTab {
  id: string;
  label: string;
  title: string;
  body: string;
  stat: string;
  statNote: string;
  icon: typeof Mic;
}

const FEATURE_TABS: readonly FeatureTab[] = [
  {
    id: "speak",
    label: "1. Speak",
    title: "Capture what the doctor actually said.",
    body: "Clinics move fast. Record a visit with consent, mark who spoke, or talk with Ayu hands-free on the way home in Malayalam, Hindi, or English. No tiny forms.",
    stat: "3 languages",
    statNote: "Malayalam, Hindi, and English by voice or note",
    icon: Mic,
  },
  {
    id: "check",
    label: "2. Check",
    title: "Every line stays tied to real words.",
    body: "Ayu drafts a clean care list linked straight to what was spoken or photographed. Anything left unstated stays blank until you set it.",
    stat: "Line by line",
    statNote: "Nothing joins your care plan until you tap confirm",
    icon: ShieldCheck,
  },
  {
    id: "daily",
    label: "3. Daily care",
    title: "Calm reminders before strips run out.",
    body: "Morning, afternoon, and night doses sit in clear order on Today, with a gentle heads-up five days before a medicine strip finishes.",
    stat: "5 days early",
    statNote: "Calm refill heads-up before tablets run low",
    icon: Bell,
  },
  {
    id: "family",
    label: "4. Family",
    title: "Peace of mind from any city.",
    body: "Share just today's simple summary with a daughter, son, or caregiver. Gentle alerts reach their phone, and you can revoke anytime.",
    stat: "One tap",
    statNote: "Choose what each caregiver sees, or pause anytime",
    icon: HeartHandshake,
  },
];

export function FeatureTabsSection({
  ayuListeningSvg,
  ayuHappySvg,
}: FeatureTabsSectionProps) {
  const [activeId, setActiveId] = useState<string>(FEATURE_TABS[0].id);
  const current = FEATURE_TABS.find((t) => t.id === activeId) ?? FEATURE_TABS[0];

  return (
    <section
      className="screen screen--porcelain chapter"
      id="how-it-works"
      data-nav-tone="porcelain"
      aria-labelledby="how-heading"
    >
      <div className="porcelain-ambient" aria-hidden="true" />

      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">How Sva works</p>
          <h2 id="how-heading">Four quiet steps. Built for real families.</h2>
        </header>

        <div className="glass-seg glass-seg--light feature-tabs-bar" role="tablist" aria-label="How Sva works">
          {FEATURE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveId(tab.id)}
                className={`glass-seg__btn ${active ? "is-active" : ""}`}
              >
                {active && (
                  <motion.span
                    layoutId="feature-tab-pill"
                    className="glass-seg__pill glass-seg__pill--light"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="glass-seg__text feature-tab-label">
                  <Icon size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{tab.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        <GlassCard tone="light" beam={true} hoverLift={false} className="feature-tab-card">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              className="feature-tab-grid"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="feature-tab-copy">
                <h3>{current.title}</h3>
                <p className="feature-tab-copy__body">{current.body}</p>

                <div className="feature-tab-stat">
                  <strong>{current.stat}</strong>
                  <span>{current.statNote}</span>
                </div>
              </div>

              <div className="mini-phone-wrap">
                <div className="mini-phone">
                  <div className="mini-phone__bar">
                    <span className="mini-phone__brand">
                      sva<span>.</span>
                    </span>
                    <span className="mini-phone__who">Amma · Meera</span>
                  </div>

                  {current.id === "speak" && (
                    <div className="mini-phone__body">
                      <div className="mini-ayu-row">
                        <img src={ayuListeningSvg} alt="" className="mini-ayu-img" />
                        <span className="mini-badge mini-badge--pink">
                          <Mic size={12} aria-hidden="true" /> Listening
                        </span>
                      </div>
                      <blockquote className="mini-quote">
                        &ldquo;Continue Metformin 500 mg twice daily after breakfast and
                        dinner.&rdquo;
                      </blockquote>
                    </div>
                  )}

                  {current.id === "check" && (
                    <div className="mini-phone__body">
                      <span className="mini-badge mini-badge--amber">Waiting for your check</span>
                      <div className="mini-rows">
                        <div className="mini-row">
                          <span>Medicine</span>
                          <strong>Metformin 500 mg</strong>
                          <Check size={13} className="mini-row__ok" aria-hidden="true" />
                        </div>
                        <div className="mini-row">
                          <span>Timing</span>
                          <strong>After breakfast &amp; dinner</strong>
                          <Check size={13} className="mini-row__ok" aria-hidden="true" />
                        </div>
                        <div className="mini-row is-blank">
                          <span>Start date</span>
                          <strong>Not spoken · You pick</strong>
                        </div>
                      </div>
                    </div>
                  )}

                  {current.id === "daily" && (
                    <div className="mini-phone__body">
                      <span className="mini-badge mini-badge--navy">Today · Morning</span>
                      <div className="mini-dose-box">
                        <div>
                          <strong>Metformin 500 mg</strong>
                          <small>After breakfast · 10 left</small>
                        </div>
                        <span className="mini-taken-chip">
                          <Check size={12} aria-hidden="true" /> Taken
                        </span>
                      </div>
                      <p className="mini-refill">
                        <Bell size={13} aria-hidden="true" /> 5-day refill heads-up: Amlodipine strip
                        running low
                      </p>
                    </div>
                  )}

                  {current.id === "family" && (
                    <div className="mini-phone__body">
                      <div className="mini-family-tile">
                        <img src={ayuHappySvg} alt="" className="mini-family-ayu" />
                        <div>
                          <strong>Amma · Meera Nair</strong>
                          <small>2 of 3 doses reported today · Evening open</small>
                        </div>
                      </div>
                      <p className="mini-chat-caption">
                        Daily updates arrive quietly on WhatsApp &amp; Telegram.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </GlassCard>
      </div>
    </section>
  );
}
