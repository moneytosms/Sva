/**
 * Pure swimming trajectory and pose sampler for the gliding background Ayu.
 * Decoupled from DOM/React so every curve, angle, and chapter tone transition
 * is deterministic and unit-tested.
 */

export type WaterTone = "deep" | "shallow";

export interface SwimWaypoint {
  /** Normalized scroll progress in [0, 1]. */
  t: number;
  /** Viewport X percentage (0..100). */
  xPct: number;
  /** Viewport Y percentage (0..100). */
  yPct: number;
  /** Depth scale factor (subtle rise/dive). */
  scale: number;
}

export interface SwimPose {
  progress: number;
  xPct: number;
  yPct: number;
  /** Heading in degrees where 0 points straight down (+Y) so nose leads glide. */
  headingDeg: number;
  /** Sinusoidal tail sway in degrees. */
  tailWaveDeg: number;
  /** Subtle gill breathing factor. */
  gillPulse: number;
  scale: number;
  tone: WaterTone;
}

export const SWIM_WAYPOINTS: readonly SwimWaypoint[] = [
  { t: 0.0, xPct: 86, yPct: 72, scale: 0.92 },
  { t: 0.19, xPct: 12, yPct: 46, scale: 1.04 },
  { t: 0.39, xPct: 88, yPct: 48, scale: 1.0 },
  { t: 0.59, xPct: 12, yPct: 54, scale: 0.94 },
  { t: 0.79, xPct: 87, yPct: 44, scale: 1.02 },
  { t: 1.0, xPct: 16, yPct: 74, scale: 0.9 },
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

function sampleSplinePoint(t: number): { xPct: number; yPct: number; scale: number } {
  const clamped = clamp01(t);
  const pts = SWIM_WAYPOINTS;
  const last = pts.length - 1;

  let seg = 0;
  for (let i = 0; i < last; i++) {
    if (clamped >= pts[i].t && clamped <= pts[i + 1].t) {
      seg = i;
      break;
    }
  }

  const p0 = pts[Math.max(0, seg - 1)];
  const p1 = pts[seg];
  const p2 = pts[Math.min(last, seg + 1)];
  const p3 = pts[Math.min(last, seg + 2)];

  const span = p2.t - p1.t || 1;
  const u = clamp01((clamped - p1.t) / span);

  return {
    xPct: catmullRom(p0.xPct, p1.xPct, p2.xPct, p3.xPct, u),
    yPct: catmullRom(p0.yPct, p1.yPct, p2.yPct, p3.yPct, u),
    scale: catmullRom(p0.scale, p1.scale, p2.scale, p3.scale, u),
  };
}

/**
 * Determine whether the current scroll position sits over a Deep Navy chapter
 * or a light Porcelain chapter so Ayu's translucent sheen adapts automatically.
 *
 * Chapter map (6 full screens):
 *  0.00 - 0.13 : Hero (Deep Navy)
 *  0.13 - 0.48 : Voice + Everyday Care (Porcelain)
 *  0.48 - 0.67 : Emergency & SOS (Deep Navy)
 *  0.67 - 0.85 : Family, Donors & Civic (Porcelain)
 *  0.85 - 1.00 : Privacy & Install (Deep Navy)
 */
export function resolveWaterTone(progress: number): WaterTone {
  const p = clamp01(progress);
  if (p < 0.13) return "deep";
  if (p < 0.48) return "shallow";
  if (p < 0.67) return "deep";
  if (p < 0.85) return "shallow";
  return "deep";
}

export function sampleSwimPose(
  progress: number,
  timeSec = 0,
  velocity = 0,
): SwimPose {
  const p = clamp01(progress);
  const curr = sampleSplinePoint(p);

  const eps = 0.015;
  const prev = sampleSplinePoint(Math.max(0, p - eps));
  const next = sampleSplinePoint(Math.min(1, p + eps));

  // Page scrolls vertically as progress increases, so include virtual downward flow
  // alongside viewport X/Y shifts so Ayu always banks naturally downward along the swim.
  const dx = next.xPct - prev.xPct;
  const dy = next.yPct - prev.yPct + 14;
  // Angle in degrees where 0deg points downward (+Y), positive rotates clockwise (leftward on screen).
  const rawAngle = Math.atan2(-dx, dy) * (180 / Math.PI);
  // Keep bank angle graceful and never upside-down.
  const headingDeg = Math.max(-52, Math.min(52, rawAngle));

  const speedBoost = Math.min(1.8, Math.abs(velocity) * 0.25);
  const phase = p * Math.PI * 10 + timeSec * 2.1;
  const tailWaveDeg = Math.sin(phase) * (9 + speedBoost * 5);
  const gillPulse = 1 + Math.sin(timeSec * 1.8 + p * Math.PI * 4) * 0.035;

  return {
    progress: p,
    xPct: curr.xPct,
    yPct: curr.yPct,
    headingDeg,
    tailWaveDeg,
    gillPulse,
    scale: curr.scale,
    tone: resolveWaterTone(p),
  };
}
