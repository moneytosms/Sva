"use client";

import { FirstAidAfterCall } from "@/components/emergency/FirstAidAfterCall";
import { Sos } from "@/components/sos/Sos";
import { isSelf, type UrgentSubject } from "@/lib/emergency/subject";
import { useT } from "@/lib/i18n/context";
import { UrgentAudio } from "./UrgentAudio";
// The #25 emergency message, same text and action as RecordSymptom. Shown in
// place of everything else; nothing is saved and no question is asked. The order is fixed: the 112 message,
// then the call link, which never waits on the mic, sign-in or network. Unless the statement is clearly
// about the speaker, SOS hides the active profile's card until an explicit press; callers without the words
// leave subject out, which counts as unknown.
export function UrgentHelp({ subject = "unknown", onBack }: { subject?: UrgentSubject; onBack: () => void }) {
  const t = useT();
  return (
    <div className="urgent" role="alert">
      <p className="urgent-message">{t("today.urgent.message")}</p>
      <p>
        <a className="button button-danger" href="tel:112">
          {t("today.urgent.call112")}
        </a>
      </p>
      <UrgentAudio />
      <FirstAidAfterCall />
      <p className="hint">
        <span>{t("today.urgent.disclaimer")}</span>{" "}
        <span>{t("today.urgent.nothingSaved")}</span>
      </p>
      <p>
        {isSelf(subject) ? <Sos variant="open" /> : <Sos variant="open" bystander />}
      </p>
      <button type="button" className="link-button" onClick={onBack}>
        {t("today.urgent.back")}
      </button>
    </div>
  );
}
