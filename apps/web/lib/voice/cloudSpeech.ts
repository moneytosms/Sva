// Sarvam/Azure recording and playback. A transfer needs the server to allow external
// providers, device-only mode off, and a per-feature grant for the active profile
// (lib/consent/grants.ts). Nothing here stores a preference or a user key.
import { Capabilities } from "@sva/contracts";
import { activeGrant, type Grant, type ProcessingFeature } from "@/lib/consent/grants";
import { apiUrl } from "@/lib/platform/api";
import { currentMode, pendingProcessingMode } from "@/lib/processing/mode";

export type CloudProvider = "sarvam" | "azure" | null;
export type SttFeature = Extract<ProcessingFeature, "short_stt" | "consultation_stt">;

let serverAllowed = false;
let provider: CloudProvider = null;

// The grant that lets this feature leave the device now, or null. A grant for another
// provider than the server now reports does not count.
export function cloudGrant(profileId: string | null, feature: SttFeature | "playback"): Grant | null {
  if (!serverAllowed || profileId === null || currentMode() === "device_only") return null;
  const g = activeGrant(profileId, feature);
  return g !== null && g.route === provider ? g : null;
}

export function cloudSpeechActive(profileId: string | null, feature: SttFeature): boolean {
  return cloudGrant(profileId, feature) !== null;
}

// The provider the server reported, or null while cloud is off or unknown.
export function cloudProviderName(): CloudProvider {
  return serverAllowed ? provider : null;
}

// Headers for /api/speak. Playback has its own grant, independent of recording.
export function cloudSpeechHeaders(profileId: string | null): Record<string, string> {
  return cloudGrant(profileId, "playback") ? { "X-Sva-External-Consent": "true" } : {};
}

// False on any failure, so an unknown server state never enables cloud.
// An aborted check (a component unmounting) leaves the last known server state in place.
export async function cloudAvailable(fetcher: typeof fetch, signal?: AbortSignal): Promise<boolean> {
  let ok = false;
  let name: CloudProvider = null;
  try {
    const pending = pendingProcessingMode();
    if (pending) await pending;
    signal?.throwIfAborted();
    const r = await fetcher(apiUrl("/api/capabilities"), { cache: "no-store", signal });
    const c = Capabilities.safeParse(await r.json());
    if (c.success && c.data.externalProvidersAllowed && c.data.cloud.provider !== null) {
      ok = true;
      name = c.data.cloud.provider;
    }
  } catch {
    ok = false;
  }
  if (!signal?.aborted) {
    serverAllowed = ok;
    provider = name;
  }
  return ok;
}
