import { useEffect, useRef } from "react";
import { sampleSwimPose } from "../../lib/swimPath";

/**
 * Subtle, translucent overhead Ayu axolotl gliding through the background water
 * as the visitor scrolls. Sits above section backdrops and behind frosted glass
 * panels so Ayu passes softly beneath translucent surfaces with backdrop blur.
 *
 * Uses direct ref transforms in a single rAF loop (zero React re-renders per frame)
 * and rests calmly without motion under prefers-reduced-motion.
 */
export function AyuSwimBackdrop() {
  const stageRef = useRef<HTMLDivElement>(null);
  const swimmerRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<SVGGElement>(null);
  const gillsLeftRef = useRef<SVGGElement>(null);
  const gillsRightRef = useRef<SVGGElement>(null);
  const rippleOneRef = useRef<HTMLSpanElement>(null);
  const rippleTwoRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const swimmer = swimmerRef.current;
    const stage = stageRef.current;
    if (!swimmer || !stage) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const applyPose = (progress: number, timeSec: number, velocity: number) => {
      const pose = sampleSwimPose(progress, timeSec, velocity);
      stage.dataset.waterTone = pose.tone;

      // Keep the Hero stage focused on the 3D Blender Ayu; fade the swimming guide in as you scroll.
      const heroReveal = Math.max(0, Math.min(1, (progress - 0.06) / 0.09));
      const baseOpacity = pose.tone === "deep" ? 0.54 : 0.42;
      stage.style.opacity = (heroReveal * baseOpacity).toFixed(3);

      const xVw = pose.xPct;
      const yVh = pose.yPct;
      swimmer.style.transform = `translate3d(calc(${xVw}vw - 50%), calc(${yVh}vh - 50%), 0) rotate(${pose.headingDeg.toFixed(2)}deg) scale(${pose.scale.toFixed(3)})`;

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
        rippleOneRef.current.style.opacity = `${Math.sin(rippleCycle * Math.PI) * 0.38}`;
      }
      if (rippleTwoRef.current) {
        rippleTwoRef.current.style.transform = `scale(${(0.55 + rippleCycle2 * 1.15).toFixed(3)})`;
        rippleTwoRef.current.style.opacity = `${Math.sin(rippleCycle2 * Math.PI) * 0.28}`;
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
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake, { passive: true });

    return () => {
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      className="ayu-water-layer"
      data-water-tone="deep"
      aria-hidden="true"
      data-testid="ayu-swim-layer"
    >
      <div ref={swimmerRef} className="ayu-swimmer">
        <span ref={rippleOneRef} className="ayu-swimmer__ripple" />
        <span ref={rippleTwoRef} className="ayu-swimmer__ripple ayu-swimmer__ripple--inner" />

        {/* Custom sculptural top-down swimming Ayu (brand tokens: #F6C9D3 / #E9A9B8 / #FCE3E8 / #E88AA3) */}
        <svg
          className="ayu-swimmer__svg"
          viewBox="0 0 180 280"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <radialGradient id="ayuGlow" cx="50%" cy="62%" r="48%">
              <stop offset="0%" stopColor="#F6C9D3" stopOpacity="0.46" />
              <stop offset="60%" stopColor="#E9A9B8" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#E9A9B8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ayuBodyGrad" x1="90" y1="242" x2="90" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FCE3E8" />
              <stop offset="52%" stopColor="#F6C9D3" />
              <stop offset="100%" stopColor="#E9A9B8" stopOpacity="0.86" />
            </linearGradient>
            <linearGradient id="ayuFinGrad" x1="90" y1="150" x2="90" y2="10" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F6C9D3" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#FCE3E8" stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {/* Soft aquatic bioluminescent halo */}
          <ellipse cx="90" cy="172" rx="76" ry="88" fill="url(#ayuGlow)" />

          {/* Articulated tail (points upward so nose leads downward glide) */}
          <g ref={tailRef} style={{ transformOrigin: "90px 136px" }}>
            <path
              d="M90 142 C82 108 86 64 90 16 C94 64 98 108 90 142 Z"
              fill="url(#ayuFinGrad)"
            />
            <path
              d="M78 138 C76 98 83 56 90 22 C97 56 104 98 102 138 Z"
              fill="url(#ayuBodyGrad)"
              fillOpacity="0.72"
            />
            <path
              d="M90 132 C89 96 89 60 90 26"
              stroke="#FCE3E8"
              strokeOpacity="0.75"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </g>

          {/* Tucked swimming limbs */}
          <path
            d="M68 134 C54 128 47 118 52 112 C58 110 66 118 73 126 Z"
            fill="#E9A9B8"
            fillOpacity="0.82"
          />
          <path
            d="M112 134 C126 128 133 118 128 112 C122 110 114 118 107 126 Z"
            fill="#E9A9B8"
            fillOpacity="0.82"
          />
          <path
            d="M64 176 C48 168 41 156 47 150 C54 148 63 158 70 166 Z"
            fill="#E9A9B8"
            fillOpacity="0.88"
          />
          <path
            d="M116 176 C132 168 139 156 133 150 C126 148 117 158 110 166 Z"
            fill="#E9A9B8"
            fillOpacity="0.88"
          />

          {/* Feathery gill fronds - left */}
          <g ref={gillsLeftRef} style={{ transformOrigin: "64px 198px" }}>
            <path
              d="M65 204 C44 198 30 185 24 172"
              stroke="#E88AA3"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M63 196 C43 184 32 169 29 155"
              stroke="#E88AA3"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeOpacity="0.88"
            />
            <path
              d="M64 188 C48 174 42 158 42 146"
              stroke="#E88AA3"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeOpacity="0.76"
            />
            <circle cx="24" cy="172" r="3.4" fill="#F6C9D3" />
            <circle cx="29" cy="155" r="3" fill="#F6C9D3" />
            <circle cx="42" cy="146" r="2.6" fill="#F6C9D3" />
          </g>

          {/* Feathery gill fronds - right */}
          <g ref={gillsRightRef} style={{ transformOrigin: "116px 198px" }}>
            <path
              d="M115 204 C136 198 150 185 156 172"
              stroke="#E88AA3"
              strokeWidth="4.6"
              strokeLinecap="round"
            />
            <path
              d="M117 196 C137 184 148 169 151 155"
              stroke="#E88AA3"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeOpacity="0.88"
            />
            <path
              d="M116 188 C132 174 138 158 138 146"
              stroke="#E88AA3"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeOpacity="0.76"
            />
            <circle cx="156" cy="172" r="3.4" fill="#F6C9D3" />
            <circle cx="151" cy="155" r="3" fill="#F6C9D3" />
            <circle cx="138" cy="146" r="2.6" fill="#F6C9D3" />
          </g>

          {/* Smooth torso and rounded leading head */}
          <path
            d="M90 246 C112 246 125 227 123 206 C121 190 112 164 106 132 C100 124 80 124 74 132 C68 164 59 190 57 206 C55 227 68 246 90 246 Z"
            fill="url(#ayuBodyGrad)"
          />

          {/* Soft translucent specular sheen on head and spine */}
          <ellipse cx="90" cy="212" rx="19" ry="22" fill="#FCE3E8" fillOpacity="0.55" />
          <path
            d="M90 200 L90 138"
            stroke="#FCE3E8"
            strokeOpacity="0.52"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Calm deep-navy eyes facing forward */}
          <circle cx="74" cy="224" r="3.4" fill="#172B40" fillOpacity="0.82" />
          <circle cx="106" cy="224" r="3.4" fill="#172B40" fillOpacity="0.82" />
          <circle cx="75.2" cy="222.8" r="1.1" fill="#FFFFFF" />
          <circle cx="107.2" cy="222.8" r="1.1" fill="#FFFFFF" />
        </svg>
      </div>
    </div>
  );
}
