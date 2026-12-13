// The one-time offer of Sarvam speech on the live screen. It writes the same session grants as
// Settings (lib/consent/grants.ts); consultation_stt stays with the visit flow.
import { grant } from "@/lib/consent/grants";
import { currentMode } from "@/lib/processing/mode";
import { cloudGrant, cloudProviderName } from "@/lib/voice/cloudSpeech";

const FEATURES = ["short_stt", "playback"] as const;
// Memory only, like the grants: a reload asks again.
const declined = new Set<string>();

/** Call after cloudAvailable() has read the server's answer. */
export function shouldAskSarvam(profileId: string): boolean {
  return (
    cloudProviderName() === "sarvam" &&
    currentMode() === "connected" &&
    !declined.has(profileId) &&
    FEATURES.some((feature) => !cloudGrant(profileId, feature))
  );
}

export function allowSarvam(profileId: string): void {
  if (cloudProviderName() !== "sarvam" || currentMode() !== "connected") return;
  for (const feature of FEATURES) grant({ feature, route: "sarvam", profileId, noticeVersion: 1 });
}

export function declineSarvam(profileId: string): void {
  declined.add(profileId);
}
