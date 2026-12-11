import { useState, type RefObject } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Menu, X } from "lucide-react";

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

export interface FloatingGlassNavProps {
  activeSection: string;
  tone: "navy" | "porcelain";
  progressRef: RefObject<HTMLSpanElement | null>;
  appUrl: string;
  guideUrl: string;
}

/**
 * Floating frosted-glass capsule navbar following the strict 3-zone top-bar contract:
 * [Brand wordmark] -- [5 single-line links with morphing glass indicator] -- [1 primary action]
 */
export function FloatingGlassNav({
  activeSection,
  tone,
  progressRef,
  appUrl,
  guideUrl,
}: FloatingGlassNavProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const items: NavItem[] = [
    { id: "voice", label: "Voice", href: "#voice" },
    { id: "features", label: "Features", href: "#features" },
    { id: "safety", label: "Safety", href: "#safety" },
    { id: "family", label: "Family", href: "#family" },
    { id: "guide", label: "Guide", href: guideUrl },
  ];

  const pillTarget = hoveredId ?? activeSection;

  return (
    <header className="glass-nav-shell" data-tone={tone}>
      <div className="glass-dock">
        <a href="#top" className="glass-dock__brand" onClick={() => setMenuOpen(false)}>
          sva<span className="glass-dock__dot">.</span>
        </a>

        <nav
          className="glass-dock__links"
          aria-label="Primary"
          onMouseLeave={() => setHoveredId(null)}
        >
          {items.map((item) => {
            const isActive = activeSection === item.id;
            const showPill = pillTarget === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className="glass-dock__link"
                aria-current={isActive ? "true" : undefined}
                onMouseEnter={() => setHoveredId(item.id)}
                onFocus={() => setHoveredId(item.id)}
                onBlur={() => setHoveredId(null)}
              >
                {showPill && (
                  <motion.span
                    layoutId="nav-glass-pill"
                    className="glass-dock__pill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="glass-dock__label">{item.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="glass-dock__actions">
          <a className="glass-cta glass-cta--nav" href={appUrl} rel="noopener">
            <span>Open Sva</span>
            <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </a>

          <button
            type="button"
            className="glass-dock__menu-btn"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? <X size={18} strokeWidth={2} /> : <Menu size={18} strokeWidth={2} />}
          </button>
        </div>

        <span className="glass-dock__progress" aria-hidden="true">
          <span
            ref={progressRef}
            className="glass-dock__progress-fill"
            style={{ transform: "scaleX(0)" }}
          />
        </span>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            className="glass-mobile-sheet"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <nav className="glass-mobile-sheet__nav" aria-label="Mobile navigation">
              {items.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  className="glass-mobile-sheet__link"
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </a>
              ))}
              <a
                className="glass-cta glass-cta--primary glass-mobile-sheet__cta"
                href={appUrl}
                rel="noopener"
                onClick={() => setMenuOpen(false)}
              >
                <span>Open Sva</span>
                <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
              </a>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
