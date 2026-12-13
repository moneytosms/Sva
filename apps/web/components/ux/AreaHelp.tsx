"use client";

import { CircleHelp } from "lucide-react";
import { useState } from "react";
import { HelpSheet, MeaningExplainer } from "@/components/ui/HelpSheet";
import { Tooltip } from "@/components/ui/Tooltip";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";

type Area = "today" | "medicines" | "appointments" | "history" | "settings";

type Copy = { title: MessageKey; items: readonly MessageKey[]; meaning?: MessageKey };

// Keys stay static literals so check-i18n can see them; history has no explainer by design.
const COPY: Record<Area, Copy> = {
  today: { title: "uxPages.help.today.title", items: ["uxPages.help.today.1", "uxPages.help.today.2", "uxPages.help.today.3"], meaning: "uxPages.meaning.verified" },
  medicines: { title: "uxPages.help.medicines.title", items: ["uxPages.help.medicines.1", "uxPages.help.medicines.2", "uxPages.help.medicines.3"], meaning: "uxPages.meaning.verified" },
  appointments: { title: "uxPages.help.appointments.title", items: ["uxPages.help.appointments.1", "uxPages.help.appointments.2", "uxPages.help.appointments.3"], meaning: "uxPages.meaning.followUp" },
  history: { title: "uxPages.help.history.title", items: ["uxPages.help.history.1", "uxPages.help.history.2", "uxPages.help.history.3"] },
  settings: { title: "uxPages.help.settings.title", items: ["uxPages.help.settings.1", "uxPages.help.settings.2", "uxPages.help.settings.3"], meaning: "uxPages.meaning.processing" },
};

// Sheet restores focus to this button on close (useReturnFocus inside Sheet).
export function AreaHelp({ area }: { area: Area }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const copy = COPY[area];
  return (
    <>
      <Tooltip label={t("uxPages.help.open")}>
        <button type="button" className="icon-button" aria-label={t("uxPages.help.open")} aria-haspopup="dialog" onClick={() => setOpen(true)}>
          <CircleHelp size={20} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </Tooltip>
      {open && (
        <HelpSheet title={t(copy.title)} items={copy.items.map((k) => ({ question: t(k) }))} onClose={() => setOpen(false)}>
          {copy.meaning && (
            <MeaningExplainer>
              <p className="hint">{t(copy.meaning)}</p>
            </MeaningExplainer>
          )}
        </HelpSheet>
      )}
    </>
  );
}

// The same copy expanded in place, for a sheet that already holds the focus trap.
export function AreaHelpInline({ area }: { area: Area }) {
  const t = useT();
  const copy = COPY[area];
  return (
    <details>
      <summary>{t(copy.title)}</summary>
      <ul className="help-sheet-list">
        {copy.items.map((k) => (
          <li key={k} className="help-sheet-item">
            <span>{t(k)}</span>
          </li>
        ))}
      </ul>
      {copy.meaning && (
        <MeaningExplainer>
          <p className="hint">{t(copy.meaning)}</p>
        </MeaningExplainer>
      )}
    </details>
  );
}
