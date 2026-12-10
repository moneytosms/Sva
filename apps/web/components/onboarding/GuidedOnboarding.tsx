"use client";

import { useReducer, useState } from "react";
import { DEFAULT_TIMEZONE } from "@/lib/db/profiles";
import { useI18n } from "@/lib/i18n/context";
import { useProfiles } from "../ProfileProvider";
import { initialDraft, reduce, validateWho } from "./flow";
import { LanguageStep } from "./LanguageStep";
import { MicExplainerStep } from "./MicExplainerStep";
import { ProfileStep } from "./ProfileStep";
import { TryAyuStep } from "./TryAyuStep";
import { WelcomeStep } from "./WelcomeStep";

// Five short steps. Skip on any step ends the guide: with no profile yet it opens the sample profiles, otherwise Today.
export function GuidedOnboarding({ onDone }: { onDone: () => void }) {
  const { t, locale, setOverrideLocale } = useI18n();
  const { profiles, createProfile, openDemo } = useProfiles();
  const [d, dispatch] = useReducer(reduce, initialDraft);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasProfile = profiles.length > 0 || d.createdId !== null;

  const finish = () => {
    // The saved profile already carries the chosen language, so the pre-profile override can go.
    setOverrideLocale(null);
    onDone();
  };
  const skip = async () => {
    if (hasProfile) return finish();
    // A failed save reports through the profile provider and keeps the guide open.
    if (await openDemo({ locale })) finish();
  };
  const back = d.step > 0 ? () => dispatch({ type: "back" }) : undefined;
  const common = { onBack: back, onSkip: () => void skip(), skipLabel: hasProfile ? t("onboarding.skip") : t("onboarding.skipDemo") };
  const next = () => dispatch({ type: "next" });

  const save = async () => {
    const v = validateWho(d);
    if (d.createdId || !v.ok) return next();
    setSaving(true);
    setError(null);
    try {
      const p = await createProfile({ displayName: v.displayName, relation: v.relation, locale, timezone: DEFAULT_TIMEZONE });
      dispatch({ type: "created", id: p.id });
      next();
    } catch {
      setError(t("settings.profile.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  switch (d.step) {
    case 0:
      return <WelcomeStep {...common} onNext={next} />;
    case 1:
      return <LanguageStep {...common} onNext={next} />;
    case 2:
      return (
        <ProfileStep
          {...common}
          draft={d}
          saving={saving}
          error={error}
          onWho={(who) => dispatch({ type: "who", who })}
          onName={(name) => dispatch({ type: "name", name })}
          onNext={() => void save()}
        />
      );
    case 3:
      return <MicExplainerStep {...common} onNext={next} />;
    default:
      return <TryAyuStep {...common} onNext={finish} />;
  }
}
