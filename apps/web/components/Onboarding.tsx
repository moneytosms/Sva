"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n/context";
import { useProfiles } from "./ProfileProvider";
import { FirstRunLayer } from "./onboarding/FirstRunLayer";
import { GuidedOnboarding } from "./onboarding/GuidedOnboarding";
import { ErrorState, LoadingState } from "./ui/StateView";

// Pages that need a profile show the guided first run until one exists. Settings can reopen it with ?onboarding=1.
export function Onboarding({ children }: { children: React.ReactNode }) {
  const { status, profiles, active } = useProfiles();
  const t = useT();
  // Once the guide has been shown it stays up until it finishes, even after it saves the first profile.
  const [shown, setShown] = useState(false);
  const [replay, setReplay] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("onboarding"));
  if (status === "ready" && profiles.length === 0 && !shown) setShown(true);

  if (status === "loading") return <LoadingState />;
  if (status === "unavailable") return <ErrorState />;
  if (shown || replay || profiles.length === 0)
    return (
      <FirstRunLayer>
      <GuidedOnboarding
        onDone={() => {
          setShown(false);
          setReplay(false);
          const url = new URL(window.location.href);
          if (url.searchParams.has("onboarding")) {
            url.searchParams.delete("onboarding");
            window.history.replaceState(null, "", url);
          }
        }}
      />
      </FirstRunLayer>
    );
  // Profiles exist but none is active, for example after the active one was deleted.
  if (!active)
    return (
      <Link href="/settings" className="button button-primary button-large">
        {t("settings.onboarding.choose")}
      </Link>
    );
  return <>{children}</>;
}
