import { PlacesSearchRequest, PlacesSearchResponse } from "@sva/contracts";
import { activeGrant, stillValid, subscribe } from "@/lib/consent/grants";
import { apiUrl } from "@/lib/platform/api";
import { currentMode } from "@/lib/processing/mode";

export type LiveFailure = "consent" | "offline" | "unavailable" | "rate_limited" | "invalid";
type Reply = { ok: true; data: PlacesSearchResponse } | { ok: false; reason: LiveFailure };

export function roundNear(lat: number, lng: number) {
  return { lat: Number(lat.toFixed(2)), lng: Number(lng.toFixed(2)) };
}

export function placesGrant(profileId: string | null) {
  const g = profileId && activeGrant(profileId, "places_live");
  return g && g.route === "google_places" && g.noticeVersion === 1 ? g : null;
}

// The profile is local context, never part of the Places request.
export async function searchLive(req: PlacesSearchRequest, signal: AbortSignal, profileId: string | null = null): Promise<Reply> {
  const permission = placesGrant(profileId);
  if (!permission || signal.aborted) return { ok: false, reason: "consent" };
  if (currentMode() !== "connected") return { ok: false, reason: "offline" };
  const parsed = PlacesSearchRequest.safeParse(req);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const { category, near, locality } = parsed.data;
  const stop = new AbortController();
  const unsubscribe = subscribe(() => { if (!stillValid(permission)) stop.abort(); });
  const cancelled = AbortSignal.any([signal, stop.signal]);
  const stale = () => cancelled.aborted || !stillValid(permission) || currentMode() !== "connected";
  try {
    const response = await fetch(apiUrl("/api/v1/places/search"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
      body: JSON.stringify({ category, locality, near: near && roundNear(near.lat, near.lng) }),
      signal: cancelled,
    });
    if (stale()) return { ok: false, reason: "consent" };
    if (!response.ok) return { ok: false, reason: response.status === 429 ? "rate_limited" : response.status === 400 ? "invalid" : "unavailable" };
    const result = PlacesSearchResponse.safeParse(await response.json().catch(() => null));
    if (stale()) return { ok: false, reason: "consent" };
    return result.success ? { ok: true, data: result.data } : { ok: false, reason: "invalid" };
  } catch {
    return { ok: false, reason: stale() ? "consent" : "offline" };
  } finally {
    unsubscribe();
  }
}
