"use client";

import { useMemo } from "react";
import { helpExamples } from "@/lib/ayu/suggestions";
import { useT } from "@/lib/i18n/context";
import type { LocaleCode } from "@/lib/i18n/types";
import { HelpSheet, MeaningExplainer } from "../ui/HelpSheet";

type Props = {
  locale: LocaleCode;
  // Called with the tapped question right after onClose.
  onAsk: (question: string) => void;
  onClose: () => void;
};

// Wraps the shared HelpSheet, which restores focus to the opening "?" button on close.
export function AyuHelpSheet({ locale, onAsk, onClose }: Props) {
  const t = useT();
  const items = useMemo(
    () =>
      helpExamples(locale)
        .flatMap((g) => g.questions)
        .map((question) => ({
          question,
          onAsk: () => {
            onClose();
            onAsk(question);
          },
        })),
    [locale, onAsk, onClose],
  );
  return (
    <HelpSheet title={t("ayuHelp.helpTitle")} items={items} onClose={onClose}>
      <h4>{t("ayuHelp.cannotTitle")}</h4>
      <p className="hint">{t("ayuHelp.cannotBody")}</p>
      <MeaningExplainer>
        <p className="hint">{t("ayuHelp.meaning")}</p>
      </MeaningExplainer>
    </HelpSheet>
  );
}
