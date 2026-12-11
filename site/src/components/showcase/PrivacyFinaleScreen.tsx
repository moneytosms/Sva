import { ArrowUpRight, HardDrive, LockKeyhole, Smartphone } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface PrivacyFinaleScreenProps {
  backdropSrc: string;
  appUrl: string;
  apkUrl: string;
  guideUrl: string;
  repoUrl: string;
}

export function PrivacyFinaleScreen({
  backdropSrc,
  appUrl,
  apkUrl,
  guideUrl,
  repoUrl,
}: PrivacyFinaleScreenProps) {
  return (
    <section
      className="screen screen--finale chapter"
      id="install"
      data-nav-tone="navy"
      aria-labelledby="privacy-heading"
    >
      <div className="stage-bg" aria-hidden="true">
        <img src={backdropSrc} alt="" loading="lazy" />
        <div className="stage-bg__scrim stage-bg__scrim--finale" />
      </div>

      <div className="screen__inner screen__inner--center">
        <header className="section-head section-head--center">
          <p className="eyebrow eyebrow--light">Private by architecture · Install anywhere</p>
          <h2 id="privacy-heading">Records stay on your phone.</h2>
          <p className="section-lede section-lede--light">
            No third-party analytics, no remote font trackers, no hidden sync.
          </p>
        </header>

        <div className="trust-glass-trio">
          <GlassCard tone="dark" className="trust-glass-tile" delay={0.04}>
            <span className="trust-glass-tile__icon" aria-hidden="true">
              <HardDrive size={17} strokeWidth={2} />
            </span>
            <span className="trust-glass-tile__tag">On your device</span>
            <h3>Your health records</h3>
            <p>
              Consultations, verified plans, readings, wallet photos, and 1930 cards live in local
              IndexedDB.
            </p>
          </GlassCard>

          <GlassCard tone="dark" className="trust-glass-tile" delay={0.1}>
            <span className="trust-glass-tile__icon" aria-hidden="true">
              <LockKeyhole size={17} strokeWidth={2} />
            </span>
            <span className="trust-glass-tile__tag">Only if you sign in</span>
            <h3>Sharing &amp; alerts</h3>
            <p>
              Accounts, consented caregiver summaries, Telegram links, Web Push, and donor opt-in
              with one-tap erasure.
            </p>
          </GlassCard>

          <GlassCard tone="dark" className="trust-glass-tile" delay={0.16}>
            <span className="trust-glass-tile__icon" aria-hidden="true">
              <Smartphone size={17} strokeWidth={2} />
            </span>
            <span className="trust-glass-tile__tag">Install from a link</span>
            <h3>Web, Android &amp; iPhone</h3>
            <p>
              Run as an offline PWA, install the signed Android APK with exact alarms, or add to
              iPhone Home Screen.
            </p>
          </GlassCard>
        </div>

        <div className="finale-actions">
          <a className="glass-cta glass-cta--primary glass-cta--lg" href={appUrl} rel="noopener">
            <span>Open Sva</span>
            <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
          </a>
          <a className="glass-cta glass-cta--outline glass-cta--lg" href={apkUrl} rel="noopener">
            <span>Android APK</span>
          </a>
          <a className="glass-cta glass-cta--outline glass-cta--lg" href={guideUrl}>
            <span>iPhone &amp; Guide</span>
          </a>
        </div>

        <footer className="finale-footer">
          <div className="finale-footer__row">
            <span className="finale-footer__mark">
              sva<span>.</span>
            </span>
            <nav className="finale-footer__links" aria-label="Footer">
              <a href={appUrl} rel="noopener">
                Open Sva
              </a>
              <a href={guideUrl}>Guide</a>
              <a href={repoUrl} rel="noopener">
                Source
              </a>
            </nav>
          </div>
          <p className="finale-footer__note">
            Early access · Synthetic sample records shown · Not for medical diagnosis or emergency
            monitoring.
          </p>
        </footer>
      </div>
    </section>
  );
}
