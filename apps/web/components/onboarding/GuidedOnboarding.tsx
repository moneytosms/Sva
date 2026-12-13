"use client";

import { useReducer, useState } from "react";
import { DEFAULT_TIMEZONE } from "@/lib/db/profiles";
import { useI18n } from "@/lib/i18n/context";
import { useProfiles } from "../ProfileProvider";
import { initialDraft, reduce, SELF_RELATION, validateName } from "./flow";
import { MicExplainerStep } from "./MicExplainerStep";
import { StartStep } from "./StartStep";
import { WelcomeStep } from "./WelcomeStep";

// Three short steps, one big button each: welcome with the language, how to start (sample data first), microphone.
// Skip ends the guide: on the welcome screen with no profile yet it opens the sample data, otherwise Today.
// The start screen shows no Skip on a first run, because its own big button already is the sample data.
export function GuidedOnboarding({ onDone }: { onDone: () => void }) {
  const { t, locale, setOverrideLocale } = useI18n();
  const { profiles, owner, createProfile, renameProfile, openDemo } = useProfiles();
  // Setting up again starts from the owner's name and renames it; a second profile is never created.
  const [d, dispatch] = useReducer(reduce, owner?.displayName ?? "", (name) => ({ ...initialDraft, name }));
  // Decided once: a guide opened with a profile already saved is a rename, even after this run adds nothing.
  const [rename] = useState(() => profiles.length > 0);
  const [busy, setBusy] = useState<"demo" | "own" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasProfile = profiles.length > 0 || d.started !== null;

  const finish = () => {
    // The saved profile already carries the chosen language, so the pre-profile override can go.
    setOverrideLocale(null);
    onDone();
  };
  const next = () => dispatch({ type: "next" });
  const back = d.step > 0 ? () => dispatch({ type: "back" }) : undefined;

  const demo = async () => {
    setBusy("demo");
    setError(null);
    // A failed save keeps the guide open on this step with a plain message, so the own-name path still works.
    let ok = false;
    try {
      ok = await openDemo({ locale });
    } catch {
      ok = false;
    } finally {
      setBusy(null);
    }
    if (!ok) return setError(t("settings.profile.saveFailed"));
    dispatch({ type: "started", how: "demo" });
    next();
  };
  const skip = async () => {
    if (hasProfile) return finish();
    if (await openDemo({ locale })) finish();
  };
  const own = async () => {
    const v = validateName(d);
    if (!v.ok) return;
    setBusy("own");
    setError(null);
    try {
      if (owner) {
        if (owner.displayName !== v.displayName) await renameProfile(owner.id, v.displayName);
        dispatch({ type: "started", how: "own" });
      } else {
        const p = await createProfile({ displayName: v.displayName, relation: SELF_RELATION, locale, timezone: DEFAULT_TIMEZONE });
        dispatch({ type: "created", id: p.id });
      }
      next();
    } catch {
      setError(t("settings.profile.saveFailed"));
    } finally {
      setBusy(null);
    }
  };
  const skipProps = { onSkip: () => void skip(), skipLabel: hasProfile ? t("onboarding.skip") : t("onboarding.skipDemo") };

  switch (d.step) {
    case 0:
      return <WelcomeStep {...skipProps} onNext={next} />;
    case 1:
      return (
        <StartStep
          {...(hasProfile ? skipProps : {})}
          onBack={back}
          draft={d}
          rename={rename}
          busy={busy}
          error={error}
          onName={(name) => dispatch({ type: "name", name })}
          onDemo={() => void demo()}
          onOwn={() => void own()}
          onNext={next}
        />
      );
    default:
      return <MicExplainerStep onBack={back} onDone={finish} />;
  }
}
