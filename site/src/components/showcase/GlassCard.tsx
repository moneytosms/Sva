import React, { useRef } from "react";
import { motion } from "motion/react";

export interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  tone?: "light" | "dark";
  hoverLift?: boolean;
  beam?: boolean;
  as?: "div" | "article" | "section";
}

/**
 * Frosted porcelain glass surface with pointer-tracking spotlight sheen
 * and optional subtle Magic-UI-inspired animated border beam.
 */
export function GlassCard({
  children,
  className = "",
  tone = "light",
  hoverLift = true,
  beam = false,
  as = "div",
}: GlassCardProps) {
  const ref = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  const Component =
    as === "article" ? motion.article : as === "section" ? motion.section : motion.div;

  return (
    <Component
      ref={ref}
      onPointerMove={handlePointerMove}
      whileHover={
        hoverLift ? { y: -2, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } } : undefined
      }
      className={`glass-panel glass-panel--${tone} ${beam ? "glass-panel--beam" : ""} ${className}`.trim()}
    >
      {beam && <span className="glass-panel__beam" aria-hidden="true" />}
      <span className="glass-panel__sheen" aria-hidden="true" />
      <div className="glass-panel__body">{children}</div>
    </Component>
  );
}
