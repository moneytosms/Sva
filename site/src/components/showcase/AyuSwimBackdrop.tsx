import { useEffect, useRef } from "react";
import { sampleSwimPose } from "../../lib/swimPath";

export interface AyuSwimBackdropProps {
  tone: "deep" | "shallow";
}

/**
 * Subtle, translucent overhead Ayu axolotl gliding through the background
 * as the visitor scrolls. Sits behind frosted porcelain glass cards so Ayu
 * passes softly beneath translucent surfaces with backdrop blur.
 */
export function AyuSwimBackdrop({ tone }: AyuSwimBackdropProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const swimmerRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<SVGGElement>(null);
  const gillsLeftRef = useRef<SVGGElement>(null);
  const gillsRightRef = useRef<SVGGElement>(null);
  const rippleOneRef = useRef<HTMLSpanElement>(null);
  const rippleTwoRef = useRef<HTMLSpanElement>(null);
  const toneRef = useRef(tone);
  toneRef.current = tone;

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.dataset.waterTone = tone;
    }
  }, [tone]);

  useEffect(() => {
    const swimmer = swimmerRef.current;
    const stage = stageRef.current;
    if (!swimmer || !stage) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applyPose = (progress: number, timeSec: number, velocity: number) => {
      const pose = sampleSwimPose(progress, timeSec, velocity);
      const currentTone = toneRef.current;
      stage.dataset.waterTone = currentTone;

      // Fade in gently once the visitor scrolls past the hero.
      const heroReveal = Math.max(0, Math.min(1, (progress - 0.05) / 0.08));
      const baseOpacity = currentTone === "deep" ? 0.34 : 0.28;
      stage.style.opacity = (heroReveal * baseOpacity).toFixed(3);

      swimmer.style.transform = `translate3d(calc(${pose.xPct}vw - 50%), calc(${pose.yPct}vh - 50%), 0) rotate(${pose.headingDeg.toFixed(2)}deg) scale(${pose.scale.toFixed(3)})`;

      if (tailRef.current) {
        tailRef.current.style.transform = `rotate(${pose.tailWaveDeg.toFixed(2)}deg)`;
      }
      if (gillsLeftRef.current) {
        gillsLeftRef.current.style.transform = `scale(${pose.gillPulse.toFixed(3)}) rotate(${(pose.tailWaveDeg * 0.25).toFixed(2)}deg)`;
      }
      if (gillsRightRef.current) {
        gillsRightRef.current.style.transform = `scale(${pose.gillPulse.toFixed(3)}) rotate(${(-pose.tailWaveDeg * 0.25).toFixed(2)}deg)`;
      }

      const rippleCycle = (timeSec * 0.34 + progress * 3.2) % 1;
      const rippleCycle2 = (rippleCycle + 0.5) % 1;
      if (rippleOneRef.current) {
        rippleOneRef.current.style.transform = `scale(${(0.55 + rippleCycle * 1.15).toFixed(3)})`;
        rippleOneRef.current.style.opacity = `${Math.sin(rippleCycle * Math.PI) * 0.32}`;
      }
      if (rippleTwoRef.current) {
        rippleTwoRef.current.style.transform = `scale(${(0.55 + rippleCycle2 * 1.15).toFixed(3)})`;
        rippleTwoRef.current.style.opacity = `${Math.sin(rippleCycle2 * Math.PI) * 0.22}`;
      }
    };

    if (reduced) {
      applyPose(0, 0, 0);
      return;
    }

    let rafId = 0;
    let running = false;
    let smoothProgress = 0;
    let prevTarget = 0;
    let velocity = 0;
    const startMs = performance.now();

    const getScrollProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return Math.max(0, Math.min(1, window.scrollY / maxScroll));
    };

    smoothProgress = getScrollProgress();
    prevTarget = smoothProgress;
    applyPose(smoothProgress, 0, 0);

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        return;
      }
      const target = getScrollProgress();
      const delta = target - prevTarget;
      prevTarget = target;
      velocity = velocity * 0.86 + delta * 110 * 0.14;
      smoothProgress += (target - smoothProgress) * 0.11;
      applyPose(smoothProgress, (now - startMs) / 1000, velocity);

      const settled =
        Math.abs(target - smoothProgress) < 0.0002 && Math.abs(velocity) < 0.008;
      if (settled) {
        smoothProgress = target;
        velocity = 0;
        applyPose(smoothProgress, (now - startMs) / 1000, 0);
        running = false;
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!running && !document.hidden) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className="ayu-water-layer"
      data-water-tone={tone}
      aria-hidden="true"
    >
      <div ref={swimmerRef} className="ayu-swimmer">
        <span ref={rippleOneRef} className="ayu-swimmer__ripple" />
        <span ref={rippleTwoRef} className="ayu-swimmer__ripple ayu-swimmer__ripple--inner" />

        <svg
          className="ayu-swimmer__svg"
          viewBox="0 0 200 260"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="ayuBodyGrad" x1="100" y1="60" x2="100" y2="230" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FCE3E8" />
              <stop offset="55%" stopColor="#F6C9D3" />
              <stop offset="100%" stopColor="#E9A9B8" />
            </linearGradient>
            <linearGradient id="ayuFinGrad" x1="100" y1="20" x2="100" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E88AA3" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#F6C9D3" stopOpacity="0.82" />
            </linearGradient>
            <radialGradient id="ayuCheekGlow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0%" stopColor="#E88AA3" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#E88AA3" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g ref={tailRef} style={{ transformOrigin: "100px 110px" }}>
            <path
              d="M100 18 C85 45, 78 82, 87 118 L113 118 C122 82, 115 45, 100 18 Z"
              fill="url(#ayuFinGrad)"
            />
            <path
              d="M100 28 C94 58, 92 86, 94 114 L106 114 C108 86, 106 58, 100 28 Z"
              fill="url(#ayuBodyGrad)"
            />
          </g>

          <path d="M84 128 C64 118, 52 120, 44 129 C54 137, 68 139, 82 141 Z" fill="#F3BDC9" />
          <path d="M116 128 C136 118, 148 120, 156 129 C146 137, 132 139, 118 141 Z" fill="#F3BDC9" />

          <path
            d="M80 114 C75 138, 76 164, 84 184 L116 184 C124 164, 125 138, 120 114 C112 108, 88 108, 80 114 Z"
            fill="url(#ayuBodyGrad)"
          />

          <path d="M78 164 C56 154, 42 158, 36 168 C48 176, 62 178, 78 177 Z" fill="#F6C9D3" />
          <path d="M122 164 C144 154, 158 158, 164 168 C152 176, 138 178, 122 177 Z" fill="#F6C9D3" />

          <g ref={gillsLeftRef} style={{ transformOrigin: "72px 190px" }}>
            <path d="M72 184 C52 172, 34 166, 22 168 C30 179, 44 186, 66 190 Z" fill="#E88AA3" opacity="0.88" />
            <path d="M70 190 C46 185, 28 186, 16 192 C28 198, 46 198, 68 196 Z" fill="#E88AA3" opacity="0.94" />
            <path d="M72 196 C52 200, 36 208, 26 216 C40 214, 56 208, 72 202 Z" fill="#E88AA3" opacity="0.86" />
          </g>

          <g ref={gillsRightRef} style={{ transformOrigin: "128px 190px" }}>
            <path d="M128 184 C148 172, 166 166, 178 168 C170 179, 156 186, 134 190 Z" fill="#E88AA3" opacity="0.88" />
            <path d="M130 190 C154 185, 172 186, 184 192 C172 198, 154 198, 132 196 Z" fill="#E88AA3" opacity="0.94" />
            <path d="M128 196 C148 200, 164 208, 174 216 C160 214, 144 208, 128 202 Z" fill="#E88AA3" opacity="0.86" />
          </g>

          <path
            d="M66 196 C66 226, 80 242, 100 242 C120 242, 134 226, 134 196 C134 176, 118 168, 100 168 C82 168, 66 176, 66 196 Z"
            fill="url(#ayuBodyGrad)"
          />

          <ellipse cx="100" cy="216" rx="22" ry="15" fill="#FCE3E8" opacity="0.6" />
          <circle cx="77" cy="212" r="9" fill="url(#ayuCheekGlow)" />
          <circle cx="123" cy="212" r="9" fill="url(#ayuCheekGlow)" />

          <circle cx="80" cy="222" r="3.6" fill="#172B40" />
          <circle cx="120" cy="222" r="3.6" fill="#172B40" />
          <circle cx="81.2" cy="221" r="1.2" fill="#FFFFFF" />
          <circle cx="121.2" cy="221" r="1.2" fill="#FFFFFF" />
        </svg>
      </div>
    </div>
  );
}
