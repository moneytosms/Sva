"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useT } from "@/lib/i18n";
import { activeGrant, grant, type ProcessingFeature, revoke, subscribe } from "@/lib/consent/grants";
import { cloudAvailable, cloudProviderName } from "@/lib/voice/cloudSpeech";
import { Switch } from "@/components/ui/Switch";

const RECORD: ProcessingFeature[] = ["short_stt", "consultation_stt"];
const PLAY: ProcessingFeature[] = ["playback"];

// True while the profile holds a grant for every one of these features.
function useGranted(profileId: string | null, features: ProcessingFeature[]): boolean {
  return useSyncExternalStore(subscribe, () => profileId !== null && features.every((f) => activeGrant(profileId, f) !== null), () => false);
}

// Shown only when the server reports a cloud provider. Turning a switch on is the separate
// external-processing consent for that feature, for the active profile only.
export function CloudSpeechSection() {
  const t = useT();
  const profileId = useProfiles().active?.id ?? null;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const on = useGranted(profileId, RECORD);
  const playback = useGranted(profileId, PLAY);

  useEffect(() => {
    const ctl = new AbortController();
    void cloudAvailable(fetch, ctl.signal).then((ok) => {
      if (!ctl.signal.aborted) setAllowed(ok);
    });
    return () => ctl.abort();
  }, []);

  if (allowed === null) return null;
  const name = cloudProviderName();
  // Without a provider the section stays hidden, as before the capability carried one.
  if (!allowed || name === null) return null;
  const provider = t(name === "azure" ? "cloudSpeech.provider.azure" : "cloudSpeech.provider.sarvam");

  const set = (features: ProcessingFeature[], v: boolean) => {
    if (profileId === null) return;
    for (const feature of features) {
      if (v) grant({ profileId, feature, route: name, noticeVersion: 1 });
      else revoke(profileId, feature);
    }
  };

  return (
    <div className="card glass">
      <h2 className="section-title">{t("cloudSpeech.title", { provider })}</h2>
      <p className="row-meta">{t("cloudSpeech.place", { provider })}</p>
      <Switch isSelected={on} onChange={(v) => set(RECORD, v)}>
        <span>
          <span className="row-title">{t("cloudSpeech.record.title", { provider })}</span>
          <span className="row-meta">{t("cloudSpeech.record.body", { provider })}</span>
        </span>
      </Switch>
      <Switch isSelected={playback} onChange={(v) => set(PLAY, v)}>
        <span>
          <span className="row-title">{t("cloudSpeech.play.title", { provider })}</span>
          <span className="row-meta">{t("cloudSpeech.play.body", { provider })}</span>
        </span>
      </Switch>
    </div>
  );
}
