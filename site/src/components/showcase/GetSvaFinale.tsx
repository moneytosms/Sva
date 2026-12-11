import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, HardDrive, LockKeyhole, Smartphone } from "lucide-react";

export interface GetSvaFinaleProps {
  appUrl: string;
  apkUrl: string;
  repoUrl: string;
}

type PlatformKey = "web" | "android" | "iphone";

const PLATFORM_GUIDES: Record<
  PlatformKey,
  {
    label: string;
    headline: string;
    steps: readonly string[];
    ctaLabel: string;
    ctaHref: string;
  }
> = {
  web: {
    label: "Browser",
    headline: "Start straight in your browser in under a minute.",
    steps: [
      "Open Sva and pick English, Malayalam, or Hindi.",
      "Try a voice check or snap your first prescription right away.",
      "Everything stays saved on your phone even if internet drops later.",
    ],
    ctaLabel: "Open Sva",
    ctaHref: "",
  },
  android: {
    label: "Android",
    headline: "Install on Android for reliable medicine reminders.",
    steps: [
      "Download the Android app directly using the link below.",
      "Allow notifications so morning and night reminders ring on time.",
      "Add an emergency card shortcut straight to your home screen.",
    ],
    ctaLabel: "Download for Android",
    ctaHref: "",
  },
  iphone: {
    label: "iPhone",
    headline: "Add Sva to your iPhone Home Screen in three taps.",
    steps: [
      "Open Sva in Safari on your iPhone.",
      "Tap the Share button at the bottom of the screen.",
      "Choose Add to Home Screen so Sva opens like an everyday app.",
    ],
    ctaLabel: "Open Sva in Safari",
    ctaHref: "",
  },
};

export function GetSvaFinale({ appUrl, apkUrl, repoUrl }: GetSvaFinaleProps) {
  const [platform, setPlatform] = useState<PlatformKey>("web");
  const current = PLATFORM_GUIDES[platform];
  const ctaHref = platform === "android" ? apkUrl : appUrl;

  return (
    <section
      className="apple-band apple-band--porcelain chapter finale-band"
      id="get-sva"
      data-nav-tone="porcelain"
      aria-labelledby="get-sva-heading"
    >
      <div className="section-container">
        <header className="apple-section-head apple-section-head--center">
          <p className="apple-eyebrow">Private by design</p>
          <h2 id="get-sva-heading">Your family&apos;s records stay on your phone.</h2>
          <p className="apple-section-lede">
            No hidden tracking, no ads, and no surprise sharing. You decide what leaves your device.
          </p>
        </header>

        <div className="trust-trio">
          <div className="apple-card apple-card--white trust-tile">
            <span className="trust-tile__icon" aria-hidden="true">
              <HardDrive size={18} strokeWidth={1.9} />
            </span>
            <h3>Kept on your phone</h3>
            <p>
              Prescriptions, verified plans, readings, and emergency cards live locally on your
              device and open even without internet.
            </p>
          </div>

          <div className="apple-card apple-card--white trust-tile">
            <span className="trust-tile__icon" aria-hidden="true">
              <LockKeyhole size={18} strokeWidth={1.9} />
            </span>
            <h3>Shared only by choice</h3>
            <p>
              Family updates and blood donor alerts stay off until you invite someone, and you can
              turn them off in one tap.
            </p>
          </div>

          <div className="apple-card apple-card--white trust-tile">
            <span className="trust-tile__icon" aria-hidden="true">
              <Smartphone size={18} strokeWidth={1.9} />
            </span>
            <h3>Made for every home phone</h3>
            <p>
              Separate profiles for Amma, Appa, and yourself on one phone, or connect across cities
              with family caregivers.
            </p>
          </div>
        </div>

        <div className="install-box">
          <div className="install-box__tabs" role="tablist" aria-label="Choose your phone">
            {(["web", "android", "iphone"] as const).map((key) => {
              const active = platform === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`install-tab ${active ? "is-active" : ""}`}
                  onClick={() => setPlatform(key)}
                >
                  {active && (
                    <motion.span
                      layoutId="install-tab-pill"
                      className="install-tab__pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    />
                  )}
                  <span className="install-tab__text">{PLATFORM_GUIDES[key].label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={platform}
              className="install-box__body"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              <h3>{current.headline}</h3>
              <ol className="install-steps">
                {current.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <div className="install-box__cta">
                <a className="apple-btn apple-btn--primary" href={ctaHref} rel="noopener">
                  <span>{current.ctaLabel}</span>
                  <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
                </a>
                {platform !== "android" && (
                  <a className="apple-text-link" href={apkUrl} rel="noopener">
                    Download for Android
                  </a>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <footer className="apple-footer">
          <div className="apple-footer__row">
            <div className="apple-footer__left">
              <span className="apple-footer__mark">
                sva<span>.</span>
              </span>
              <p className="apple-footer__note">
                Early access with sample records shown. Sva does not give medical advice and does
                not replace calling 112.
              </p>
            </div>

            <div className="apple-footer__right">
              <a href={appUrl} rel="noopener" className="apple-footer__link">
                Open Sva
              </a>
              <a href={apkUrl} rel="noopener" className="apple-footer__link">
                Android
              </a>
              <a
                href={repoUrl}
                rel="noopener"
                className="apple-footer__github"
                aria-label="Sva open source on GitHub"
                title="Open source on GitHub"
              >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                  <path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.51v-1.8c-2.92.63-3.54-1.24-3.54-1.24-.48-1.21-1.17-1.53-1.17-1.53-.96-.65.07-.64.07-.64 1.06.08 1.62 1.09 1.62 1.09.94 1.61 2.47 1.15 3.07.88.09-.68.37-1.15.67-1.41-2.33-.27-4.78-1.17-4.78-5.19 0-1.15.41-2.09 1.08-2.82-.11-.27-.47-1.35.1-2.8 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.58 1.45.22 2.53.11 2.8.67.73 1.08 1.67 1.08 2.82 0 4.03-2.45 4.92-4.79 5.18.38.33.72.97.72 1.96v2.9c0 .28.19.62.73.51A10.5 10.5 0 0 0 12 1.5Z" />
                </svg>
              </a>
            </div>
          </div>
        </footer>
      </div>
    </section>
  );
}
