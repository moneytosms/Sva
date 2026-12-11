import React, { useRef } from "react";
import { motion } from "motion/react";

export interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  tone?: "light" | "dark";
  delay?: number;
  hoverLift?: boolean;
  as?: "div" | "article" | "section";
}

/**
 * 21st.dev-inspired frosted glass spotlight surface.
 * Pointer coordinates update CSS custom properties directly (zero React re-renders).
 */
export function GlassCard({
  children,
  className = "",
  tone = "light",
  delay = 0,
  hoverLift = true,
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
      initial={false}
      whileInView={{ y: [10, 0] }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={hoverLift ? { y: -4, transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } } : undefined}
      className={`glass-panel glass-panel--${tone} ${className}`.trim()}
    >
      <span className="glass-panel__sheen" aria-hidden="true" />
      <div className="glass-panel__body">{children}</div>
    </Component>
  );
}
