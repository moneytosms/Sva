"use client";

import Link from "next/link";
import { useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { contactLabel, SOS_CONTACT_MAX } from "@/lib/emergency/sosMessage";
import { useT } from "@/lib/i18n/context";
import { requestSmsPermission, smsBridgeAvailable } from "@/lib/platform/sms";
import { EmergencyCardDetails } from "@/lib/plan/visitPreparation";
import styles from "./SosContactsSection.module.css";

// Opt-in list for the fixed SOS text (#240). Mounted by the SOS settings page. Saves through the profile's emergency-card write.
export function SosContactsSection() {
  const t = useT();
  const { active, saveEmergencyCard, session: manager } = useProfiles();
  const session = useSession();
  const [message, setMessage] = useState<"denied" | "failed" | null>(null);
  const card = active?.emergencyCard;
  if (!active) return null;

  const contacts = card?.contacts ?? [];
  const on = contacts.filter((c) => c.sosMessage === true).length;

  // `at` is the session to commit under; after the Android permission prompt the app resumes with a
  // newer session for the same profile, so toggleAuto passes the current one if the profile is unchanged.
  async function save(change: (details: EmergencyCardDetails) => EmergencyCardDetails, at = session) {
    if (!card) return;
    const details = Object.fromEntries(Object.entries(card).filter(([key]) => key !== "reviewedAt"));
    setMessage(null);
    try {
      await saveEmergencyCard(at, change(EmergencyCardDetails.parse(details)));
    } catch {
      setMessage("failed");
    }
  }

  const toggleContact = (index: number, checked: boolean) =>
    save((d) => ({ ...d, contacts: d.contacts.map((c, i) => (i === index ? { ...c, sosMessage: checked } : c)) }));

  async function toggleAuto(checked: boolean) {
    if (checked && !(await requestSmsPermission())) return setMessage("denied");
    const now = manager.current();
    await save((d) => ({ ...d, sosAutoText: checked }), now.profileId === session.profileId ? now : session);
  }

  return (
    <section className="card glass" aria-labelledby="sos-contacts-heading">
      <h2 id="sos-contacts-heading" className="section-heading">
        {t("sos.settings.heading")}
      </h2>
      {contacts.length === 0 ? (
        <>
          <p className="hint">{t("sos.settings.none")}</p>
          <Link href="/emergency" className="button">
            {t("sos.settings.edit")}
          </Link>
        </>
      ) : (
        <>
          <ul className={styles.list}>
            {contacts.map((c, i) => {
              const checked = c.sosMessage === true;
              const noPhone = !c.phone;
              return (
                <li key={`${c.name}:${c.phone}:${i}`}>
                  <label className="switch-row">
                    <span>
                      <span className="row-title">{t("sos.settings.toggle", { name: contactLabel(c) || String(i + 1) })}</span>
                      {noPhone && <span className="row-meta">{t("sos.settings.noPhone")}</span>}
                    </span>
                    <input type="checkbox" role="switch" className="switch" checked={checked} disabled={noPhone || (!checked && on >= SOS_CONTACT_MAX)} onChange={(e) => void toggleContact(i, e.target.checked)} />
                  </label>
                </li>
              );
            })}
          </ul>
          <p className={`hint ${styles.note}`}>{t("sos.settings.limit")}</p>
          {smsBridgeAvailable() && (
            <label className="switch-row">
              <span>
                <span className="row-title">{t("sos.settings.auto")}</span>
                <span className="row-meta">{t("sos.settings.autoNote")}</span>
              </span>
              <input type="checkbox" role="switch" className="switch" checked={card?.sosAutoText === true} onChange={(e) => void toggleAuto(e.target.checked)} />
            </label>
          )}
        </>
      )}
      <p className="hint" role="status">
        {message === "denied" ? t("sos.settings.denied") : message === "failed" ? t("sos.settings.saveFailed") : ""}
      </p>
    </section>
  );
}
