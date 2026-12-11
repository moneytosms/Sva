import { Droplets, HeartHandshake, MapPin, ShieldAlert } from "lucide-react";
import { GlassCard } from "./GlassCard";

export interface FamilyCivicScreenProps {
  backdropSrc: string;
}

export function FamilyCivicScreen({ backdropSrc }: FamilyCivicScreenProps) {
  return (
    <section
      className="screen screen--story chapter"
      id="family"
      data-nav-tone="porcelain"
      aria-labelledby="family-heading"
    >
      <div className="stage-bg" aria-hidden="true">
        <img src={backdropSrc} alt="" loading="lazy" />
        <div className="stage-bg__scrim stage-bg__scrim--coastal" />
      </div>

      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">Care circle, donors &amp; civic help</p>
          <h2 id="family-heading">Connected care, on your terms.</h2>
        </header>

        <div className="trio-glass-grid">
          {/* Card 1: Family Circle & Telegram */}
          <GlassCard tone="light" className="feature-glass-card" delay={0.04} as="article">
            <div className="feature-glass-card__head">
              <span className="feature-glass-card__icon" aria-hidden="true">
                <HeartHandshake size={18} strokeWidth={2} />
              </span>
              <span className="feature-glass-card__scope">After you sign in</span>
            </div>
            <h3>Family circle &amp; Telegram</h3>

            <div className="dark-inset-card">
              <div className="dark-inset-card__top">
                <strong>Amma · Meera Nair</strong>
                <span>Updated 12 m ago</span>
              </div>
              <p>2 of 3 doses taken today · Evening dose open</p>
            </div>

            <div className="soft-inset-row">
              <span>@SvaCareBot · Telegram quick help</span>
              <strong>Voice checks, daily digests &amp; 60-min nudges</strong>
            </div>

            <p className="feature-glass-card__foot">
              Invite by link, QR, or 6-digit code. Pick scopes per person and revoke any time.
            </p>
          </GlassCard>

          {/* Card 2: Blood Donor Circle */}
          <GlassCard tone="light" className="feature-glass-card" delay={0.1} as="article">
            <div className="feature-glass-card__head">
              <span className="feature-glass-card__icon" aria-hidden="true">
                <Droplets size={18} strokeWidth={2} />
              </span>
              <span className="feature-glass-card__scope">After you sign in</span>
            </div>
            <h3>Blood donor circle</h3>

            <div className="donor-inset">
              <span className="donor-inset__badge">B+</span>
              <div>
                <strong>Kochi · Whole blood</strong>
                <span>Quiet-hours &amp; NSBC 2022 interval matched</span>
              </div>
            </div>

            <div className="soft-inset-row">
              <span>Privacy first · One-tap withdraw</span>
              <strong>Phone numbers appear only after a donor accepts</strong>
            </div>

            <p className="feature-glass-card__foot">
              Includes on-device eligibility self-check, shareable request composer, and official
              eRaktKosh links.
            </p>
          </GlassCard>

          {/* Card 3: Civic Help, 1930 Scam Shield & Verified Places */}
          <GlassCard tone="light" className="feature-glass-card" delay={0.16} as="article">
            <div className="feature-glass-card__head">
              <span className="feature-glass-card__icon" aria-hidden="true">
                <ShieldAlert size={18} strokeWidth={2} />
              </span>
              <span className="feature-glass-card__scope">On-device · No account</span>
            </div>
            <h3>Civic help &amp; 1930 shield</h3>

            <div className="soft-inset-row">
              <span>Scam warning check &amp; golden-hour card</span>
              <strong>Read-aloud 1930 cyber fraud report card</strong>
            </div>

            <div className="soft-inset-row">
              <span>Cited scheme guides &amp; Q&amp;A</span>
              <strong>PM-JAY · Vay Vandana 70+ · KASP · eSanjeevani</strong>
            </div>

            <p className="feature-glass-card__foot">
              <MapPin size={14} strokeWidth={2} aria-hidden="true" />
              <span>Curated Kerala hospitals, blood centres, and Jan Aushadhi directory.</span>
            </p>
          </GlassCard>
        </div>
      </div>
    </section>
  );
}
