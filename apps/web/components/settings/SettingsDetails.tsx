"use client";

import Link from "next/link";
import { AccountSection } from "@/components/account/AccountSection";
import { SignedInOnly, SignedInRoute } from "@/components/account/SignedInGate";
import { AyuWelcome } from "@/components/AyuWelcome";
import { DeleteAndReset } from "@/components/DeleteData";
import { ExportProfile } from "@/components/ExportProfile";
import { InstallPrompt } from "@/components/InstallPrompt";
import { ProfileSection } from "@/components/ProfileControls";
import { ServiceStatus } from "@/components/ServiceStatus";
import { ProcessingConsentSection } from "./ProcessingConsentSection";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import { LanguageSection } from "./LanguageSection";
import { NotificationsSection } from "./NotificationsSection";
import { RemindersSection } from "./RemindersSection";
import { SettingsCard, SettingsDetail } from "./SettingsUI";
import styles from "./SettingsScreen.module.css";
import { SosContactsSection } from "./SosContactsSection";
import { TelegramSection } from "./TelegramSection";
import { VoiceSection } from "./VoiceSection";
import { YourProfile } from "./YourProfile";

export function ProfileDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.profile")}>
      <SettingsCard quiet>
        <YourProfile />
      </SettingsCard>
    </SettingsDetail>
  );
}

export function AccountDetail() {
  const t = useT();
  const { status } = useAccount();
  return (
    <SettingsDetail title={t("settings.row.account")}>
      <SettingsCard>
        {status === "signed_out" && <p>{t("settings.account.signInHint")}</p>}
        <AccountSection embedded />
      </SettingsCard>
    </SettingsDetail>
  );
}

export function LanguageDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.language")}>
      <SettingsCard quiet>
        <LanguageSection />
      </SettingsCard>
    </SettingsDetail>
  );
}

export function VoiceDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.voice")}>
      <SettingsCard quiet>
        <VoiceSection />
      </SettingsCard>
      <SettingsCard>
        <AyuWelcome />
      </SettingsCard>
      <ProcessingConsentSection />
    </SettingsDetail>
  );
}

export function RemindersDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.reminders")}>
      <SettingsCard>
        <RemindersSection />
      </SettingsCard>
      <SignedInOnly>
        <SettingsCard>
          <NotificationsSection />
        </SettingsCard>
      </SignedInOnly>
      <SettingsCard>
        <InstallPrompt />
      </SettingsCard>
    </SettingsDetail>
  );
}

export function SosDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.sos")}>
      <SettingsCard quiet>
        <SosContactsSection />
      </SettingsCard>
    </SettingsDetail>
  );
}

export function TelegramDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.telegram")}>
      <SignedInRoute>
        <SettingsCard quiet>
          <TelegramSection />
        </SettingsCard>
      </SignedInRoute>
    </SettingsDetail>
  );
}

export function DataDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.data")}>
      <SettingsCard>
        <ProfileSection />
      </SettingsCard>
      <SettingsCard>
        <ExportProfile />
      </SettingsCard>
      <section className={styles.zone} aria-labelledby="settings-danger-heading">
        <h2 id="settings-danger-heading" className="section-heading">
          {t("settings.danger.heading")}
        </h2>
        <DeleteAndReset />
      </section>
    </SettingsDetail>
  );
}

export function AboutDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.about")}>
      <SettingsCard>
        <h2 className="section-heading">{t("settings.early.heading")}</h2>
        <p>{t("settings.early.body")}</p>
      </SettingsCard>
      <SettingsCard>
        <ServiceStatus />
      </SettingsCard>
      <SettingsCard>
        <Link href="/about">{t("settings.link.about")}</Link>
      </SettingsCard>
    </SettingsDetail>
  );
}
