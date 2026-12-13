// Per-feature processing grants for the active browser session. Memory only:
// nothing is written to IndexedDB, localStorage or the network, so a reload
// drops every grant (external grants are session-scoped per #270 A). A grant
// is bound to one profile, feature, route and notice version; any change
// replaces it, and callers check `stillValid` before applying late results.

export const PROCESSING_FEATURES = ["short_stt", "consultation_stt", "playback", "intent", "extraction", "ocr", "places_live"] as const;
export type ProcessingFeature = (typeof PROCESSING_FEATURES)[number];

export type GrantScope = { profileId: string; feature: ProcessingFeature; route: string; noticeVersion: number };
export type Grant = GrantScope & { id: string; grantedAt: number };

const FEATURE_SET = new Set<string>(PROCESSING_FEATURES);
const grants = new Map<string, Grant>();
const listeners = new Set<() => void>();

// NUL cannot appear in a profile id, so the key cannot collide across profiles.
function keyOf(profileId: string, feature: ProcessingFeature): string {
  return `${profileId}\u0000${feature}`;
}

function notify(): void {
  for (const fn of listeners) fn();
}

export function grant(scope: GrantScope, now: () => number = Date.now): Grant {
  if (!FEATURE_SET.has(scope.feature)) throw new Error("Unknown processing feature");
  const g: Grant = {
    profileId: scope.profileId,
    feature: scope.feature,
    route: scope.route,
    noticeVersion: scope.noticeVersion,
    id: crypto.randomUUID(),
    grantedAt: now(),
  };
  grants.set(keyOf(g.profileId, g.feature), g);
  notify();
  return g;
}

export function activeGrant(profileId: string, feature: ProcessingFeature): Grant | null {
  return grants.get(keyOf(profileId, feature)) ?? null;
}

export function revoke(profileId: string, feature: ProcessingFeature): void {
  grants.delete(keyOf(profileId, feature));
  notify();
}

export function revokeProfile(profileId: string): void {
  for (const [key, g] of grants) {
    if (g.profileId === profileId) grants.delete(key);
  }
  notify();
}

export function revokeAll(): void {
  grants.clear();
  notify();
}

// Identity, not equality: a replaced or revoked grant object is never valid again.
export function stillValid(g: Grant): boolean {
  return grants.get(keyOf(g.profileId, g.feature)) === g;
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
