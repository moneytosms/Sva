"use client";

import { ArrowRight, BookOpenCheck, Mic, type LucideIcon, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { type LocaleCode } from "@/lib/db/profiles";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { AyuAvatar } from "./ayu/AyuAvatar";
import { useProfiles } from "./ProfileProvider";
import { LANGUAGES } from "./settings/LanguageSection";
import { SkeletonCard } from "./ui/Skeleton";

const STEPS: { icon: LucideIcon; titleKey: MessageKey }[] = [
  { icon: Mic, titleKey: "settings.onboarding.record" },
  { icon: BookOpenCheck, titleKey: "settings.onboarding.check" },
  { icon: ShieldCheck, titleKey: "settings.onboarding.follow" },
];

// Pages that need a profile show the welcome until the sample profiles exist.
export function Onboarding({ children }: { children: React.ReactNode }) {
  const { status, profiles, active, openDemo, error } = useProfiles();
  const { locale, t, setOverrideLocale } = useI18n();
  // Ayu's voice follows the screen language until the visitor picks a different one.
  const [voice, setVoice] = useState<LocaleCode | null>(null);
  const voiceLocale = voice ?? locale;

  if (status === "loading")
    return (
      <div style={{ display: "grid", gap: "16px" }}>
        <SkeletonCard
          header={<AyuAvatar state="thinking" size={64} />}
          lines={3}
          widths={["40%", "100%", "70%"]}
        />
        <SkeletonCard lines={2} widths={["55%", "85%"]} decorative />
      </div>
    );
  if (status === "unavailable")
    return (
      <p className="notice" role="alert">
        {t("settings.profile.storageUnavailable")}
      </p>
    );
  if (profiles.length > 0 && active) return <>{children}</>;

  return (
    <section className="welcome glass-strong" aria-labelledby="welcome-heading">
      <div className="welcome-ayu">
        <AyuAvatar state="happy" size={120} label={t("settings.onboarding.avatarLabel")} />
      </div>
      <h2 id="welcome-heading" className="welcome-heading">
        {t("settings.onboarding.tagline")}
      </h2>
      <ol className="welcome-steps">
        {STEPS.map(({ icon: Icon, titleKey }, i) => (
          <li key={titleKey} className="welcome-step">
            <span className="welcome-step-icon" aria-hidden="true">
              <Icon size={20} strokeWidth={1.75} />
            </span>
            <span className="welcome-step-num">{i + 1}</span>
            <span className="row-title">{t(titleKey)}</span>
          </li>
        ))}
      </ol>
      {profiles.length === 0 && (
        <div>
          <fieldset className="field">
            <legend className="field-label">{t("language.screen")}</legend>
            {LANGUAGES.map((l) => (
              <label key={l.code} className="choice" lang={l.lang}>
                <input type="radio" name="onboarding-screen-language" value={l.code} checked={locale === l.code} onChange={() => setOverrideLocale(l.code)} />
                <span>{l.label}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="field">
            <legend className="field-label">{t("language.voice")}</legend>
            {LANGUAGES.map((l) => (
              <label key={l.code} className="choice" lang={l.lang}>
                <input type="radio" name="onboarding-voice-language" value={l.code} checked={voiceLocale === l.code} onChange={() => setVoice(l.code)} />
                <span>{l.label}</span>
              </label>
            ))}
          </fieldset>
        </div>
      )}
      <div className="actions">
        {profiles.length === 0 ? (
          <button
            type="button"
            className="button button-primary button-large"
            onClick={() => {
              // The pre-profile override is dropped once the saved profile carries the same language.
              // An untouched voice choice is not saved, so it keeps following the screen language.
              // The override is cleared only once the profile is saved; a failed save keeps the choice.
              void openDemo({ locale, voiceLocale: voice ?? undefined }).then((ok) => {
                if (ok) setOverrideLocale(null);
              });
            }}
          >
            {t("settings.onboarding.meet")}
            <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : (
          <Link href="/settings" className="button button-primary button-large">
            {t("settings.onboarding.choose")}
            <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
      </div>
      <p className="hint">{t("settings.onboarding.early")}</p>
      <p className="hint">
        <Link href="/account">{t("account.onboardingLink")}</Link>
      </p>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
