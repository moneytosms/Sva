import type { LivePlace } from "@sva/contracts";
import { isLocalDate, localDateIn } from "../plan/dates";
import type { Accessibility, Cleanliness } from "./placeSchema";

export const CLEANLINESS_MAX_AGE_DAYS = 30;

export type AccessFeature = "entrance" | "parking" | "seating" | "toilet";
export const ACCESS_FEATURES: readonly AccessFeature[] = ["entrance", "parking", "seating", "toilet"];
export type AccessRow = {
  feature: AccessFeature;
  value: "yes" | "no" | "unknown";
  source: "sva_checked" | "google_places" | null;
  checked: string | null;
  sourceUrl: string | null;
};

function unknownRow(feature: AccessFeature): AccessRow {
  return { feature, value: "unknown", source: null, checked: null, sourceUrl: null };
}

export function accessRows(a: Accessibility | undefined): AccessRow[] {
  return ACCESS_FEATURES.map((feature) => {
    const claim = a?.[feature];
    if (!claim || claim.value === "unknown" || !claim.checked || !claim.sourceUrl) return unknownRow(feature);
    return { feature, value: claim.value, source: "sva_checked", checked: claim.checked, sourceUrl: claim.sourceUrl };
  });
}

export function liveAccessRows(a: LivePlace["accessibility"]): AccessRow[] {
  return ACCESS_FEATURES.map((feature) => {
    const value = a?.[feature];
    if (value !== "yes" && value !== "no") return unknownRow(feature);
    return { feature, value, source: "google_places", checked: null, sourceUrl: null };
  });
}

export type CleanlinessView =
  | { kind: "unknown" }
  | { kind: "observed"; observed: string; sourceTitle: string; sourceUrl: string; ageDays: number };

export function cleanlinessView(c: Cleanliness | undefined, today: Date, maxAgeDays = CLEANLINESS_MAX_AGE_DAYS): CleanlinessView {
  if (!c || !Number.isFinite(today.getTime()) || !Number.isInteger(maxAgeDays) || maxAgeDays < 0 || !isLocalDate(c.observed)) {
    return { kind: "unknown" };
  }
  // Treat both date strings as midnight UTC only for calendar arithmetic. The
  // instant is first converted to its Kerala calendar date, independent of host TZ.
  const todayInKerala = localDateIn(today, "Asia/Kolkata");
  const ageDays = (Date.parse(todayInKerala) - Date.parse(c.observed)) / 86_400_000;
  if (ageDays < 0 || ageDays > maxAgeDays) return { kind: "unknown" };
  return { kind: "observed", observed: c.observed, sourceTitle: c.sourceTitle, sourceUrl: c.sourceUrl, ageDays };
}
