"use client";

import { Check } from "lucide-react";
import { useT } from "@/lib/i18n/context";
import { useCanSwitchProfiles, useProfiles } from "./ProfileProvider";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

export function ProfileSection() {
  const t = useT();
  const { status, profiles, active, error, openDemo, switchProfile } = useProfiles();
  const canSwitch = useCanSwitchProfiles();
  return (
    <section aria-labelledby="profile-heading">
      <h2 id="profile-heading" className="section-heading">
        {t("settings.profile.heading")}
      </h2>
      {status === "loading" && <div className="skeleton skeleton-line" />}
      {status === "unavailable" && (
        <p className="notice" role="alert">
          {t("settings.profile.storageUnavailable")}
        </p>
      )}
      {status === "ready" && profiles.length === 0 && (
        <div className="actions">
          <button type="button" className="button button-primary" onClick={() => void openDemo()}>
            {t("settings.profile.loadSamples")}
          </button>
        </div>
      )}
      {canSwitch && (
        <ul className="profile-list" aria-label={t("shell.profile.default")}>
          {profiles.map((p) => {
            const on = p.id === active?.id;
            return (
              <li key={p.id}>
                <button type="button" className="profile-option" aria-pressed={on} onClick={() => !on && void switchProfile(p.id)}>
                  <span className="avatar" aria-hidden="true">
                    {initials(p.displayName)}
                  </span>
                  <span className="profile-option-text">
                    <span className="row-title">{p.displayName}</span>
                    <span className="row-meta">
                      {p.relation}
                    </span>
                  </span>
                  {on && <Check size={18} strokeWidth={2} aria-hidden="true" className="profile-check" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
