"use client";

import { useMemo } from "react";
import { useT } from "@/lib/i18n/context";
import { CoachMark } from "../ui/CoachMark";

// Three first-run tips for Ask Ayu. #143 ships CoachMark (one tip at a time with Next), not a CoachMarkStrip;
// its dismissal is stored in IndexedDB meta under "ask_ayu", so it never returns once dismissed.
export function AyuCoachMarks() {
  const t = useT();
  const steps = useMemo(
    () => [
      { title: t("ayuHelp.coach.speak.title"), body: t("ayuHelp.coach.speak.body") },
      { title: t("ayuHelp.coach.chip.title"), body: t("ayuHelp.coach.chip.body") },
      { title: t("ayuHelp.coach.help.title"), body: t("ayuHelp.coach.help.body") },
    ],
    [t],
  );
  return <CoachMark surface="ask_ayu" steps={steps} />;
}
