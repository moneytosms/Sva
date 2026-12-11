"use client";

import { useState } from "react";
import { validateName } from "@/components/onboarding/flow";
import { ReplayOnboardingButton } from "@/components/onboarding/ReplayOnboardingButton";
import { useProfiles } from "@/components/ProfileProvider";
import { useT } from "@/lib/i18n/context";

// The one local profile: edit the name or walk the welcome guide again. Nothing is deleted.
export function YourProfile() {
  const t = useT();
  const { owner, renameProfile } = useProfiles();
  const [draft, setDraft] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saved" | "failed">("idle");
  if (!owner) return null;
  const name = draft ?? owner.displayName;
  const v = validateName({ name });
  const save = async () => {
    if (!v.ok) return;
    try {
      await renameProfile(owner.id, v.displayName);
      setDraft(null);
      setState("saved");
    } catch {
      setState("failed");
    }
  };
  return (
    <section aria-labelledby="your-profile-heading">
      <h2 id="your-profile-heading" className="section-heading">
        {t("settings.you.heading")}
      </h2>
      <label className="field">
        <span className="field-label">{t("settings.you.name")}</span>
        <input
          className="input"
          type="text"
          autoComplete="off"
          maxLength={60}
          value={name}
          onChange={(e) => {
            setDraft(e.target.value);
            setState("idle");
          }}
        />
      </label>
      <div className="actions">
        <button type="button" className="button button-primary" disabled={!v.ok || name.trim() === owner.displayName} onClick={() => void save()}>
          {t("settings.you.save")}
        </button>
        <ReplayOnboardingButton />
      </div>
      <p className="hint" role="status">
        {state === "saved" && t("settings.you.saved")}
        {state === "failed" && t("settings.profile.saveFailed")}
      </p>
    </section>
  );
}
