"use client";

import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { loadRecords } from "@/lib/ayu/answer";
import { buildSuggestions, type SuggestionChip } from "@/lib/ayu/suggestions";
import { useT } from "@/lib/i18n/context";

// Chips for the active profile, rebuilt from its real records. The read goes through session.guard, so a
// profile switch drops a late result; chips tagged with another profile are never returned.
export function useSuggestionChips(): SuggestionChip[] {
  const { active, plans, doses, consultations, session: manager } = useProfiles();
  const session = useSession();
  const [loaded, setLoaded] = useState<{ profileId: string; chips: SuggestionChip[] } | null>(null);
  const profileId = active?.id;
  const locale = active?.locale;
  const timeZone = active?.timezone;
  useEffect(() => {
    if (!profileId || !locale || !timeZone || !plans || !doses) return;
    let live = true;
    manager
      .guard(session, loadRecords(profileId, plans, doses, consultations))
      .then((records) => live && setLoaded({ profileId, chips: buildSuggestions({ records, locale, now: new Date(), timeZone }) }))
      // A failed read shows no chips rather than guessed ones.
      .catch(() => live && setLoaded(null));
    return () => {
      live = false;
    };
  }, [manager, session, profileId, locale, timeZone, plans, doses, consultations]);
  return loaded && loaded.profileId === profileId ? loaded.chips : [];
}

type Props = {
  chips: readonly SuggestionChip[];
  // Pass true while recording or in urgent mode: chips are hidden, not just disabled.
  hidden?: boolean;
  disabled?: boolean;
  locale: string;
  onSelect: (text: string) => void;
};

export function Suggestions({ chips, hidden, disabled, locale, onSelect }: Props) {
  const t = useT();
  if (hidden || chips.length === 0) return null;
  return (
    <div className="chip-row" role="group" aria-label={t("ayuHelp.suggestionsLabel")}>
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className="chip"
          lang={locale}
          disabled={disabled}
          style={{ minHeight: 44, height: "auto", padding: "8px 14px", textAlign: "start" }}
          onClick={() => onSelect(c.text)}
        >
          {c.text}
        </button>
      ))}
    </div>
  );
}
