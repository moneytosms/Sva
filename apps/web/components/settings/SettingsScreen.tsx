"use client";

import { BellRing, Cpu, Database, Globe, Info, LifeBuoy, Mic, PhoneCall, Send, ShieldAlert, UserRound, UserRoundCog, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { SignedInOnly } from "@/components/account/SignedInGate";
import { AreaHelp } from "@/components/ux/AreaHelp";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import { onAppResume } from "@/lib/platform/lifecycle";
import { reminderScheduler } from "@/lib/platform/reminders";
import { isNative } from "@/lib/platform/runtime";
import { LANGUAGES } from "./LanguageSection";
import { LoadDemoSection } from "./LoadDemoSection";
import { MovedNotice } from "./MovedNotice";
import { SettingsGroup, SettingsRow } from "./SettingsUI";
import styles from "./SettingsScreen.module.css";

// Older links named a heading on the one-page settings (for example "Export first" from a delete preview).
const HASH_PAGE = ["#export-heading", "#profile-heading", "#delete-heading"];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

// Closed-app reminder permission, shown only on the Android app where it can change.
function useReminderState(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isNative()) return;
    const read = () => void reminderScheduler().permissions().then((p) => setOn(p.notifications === "granted"), () => setOn(null));
    read();
    return onAppResume(read);
  }, []);
  return on;
}

// Phone-style settings: a profile row, then grouped lists. Each row opens its own page under /settings/.
export function SettingsScreen() {
  const t = useT();
  const router = useRouter();
  const { owner, active } = useProfiles();
  const { status, user } = useAccount();
  const remindersOn = useReminderState();

  useEffect(() => {
    if (HASH_PAGE.includes(window.location.hash)) router.replace(`/settings/data/${window.location.hash}`);
  }, [router]);

  const name = owner?.displayName ?? t("settings.you.heading");
  const language = LANGUAGES.find((l) => l.code === active?.locale)?.label;
  const signedIn = status === "signed_in";

  return (
    <div className={styles.root}>
      <PageHeader title={t("settings.title")}>
        <AreaHelp area="settings" />
      </PageHeader>
      <MovedNotice />
      <Link href="/settings/profile" className={styles.me}>
        <span className={styles.avatar} aria-hidden="true">
          {initials(name) || <UserRound size={22} strokeWidth={1.75} />}
        </span>
        <span className={styles.meText}>
          <span className={styles.meName}>{name}</span>
          <span className={styles.meSub}>{signedIn && user ? t("settings.signedInAs", { email: user.email }) : t("settings.notSignedIn")}</span>
        </span>
      </Link>

      <SettingsGroup>
        <SettingsRow href="/settings/profile" icon={UserRoundCog} label={t("settings.row.profile")} />
        <SettingsRow href="/settings/account" icon={UserRound} label={t("settings.row.account")} value={signedIn ? t("settings.signedIn") : t("settings.notSignedIn")} />
      </SettingsGroup>

      <SettingsGroup title={t("settings.group.prefs")} tone="ok">
        <SettingsRow href="/settings/language" icon={Globe} label={t("settings.row.language")} value={language} />
        <SettingsRow href="/settings/voice" icon={Mic} label={t("settings.row.voice")} />
        <SettingsRow href="/settings/processing" icon={Cpu} label={t("settings.row.processing")} />
        <SettingsRow
          href="/settings/reminders"
          icon={BellRing}
          label={t("settings.row.reminders")}
          value={remindersOn === null ? undefined : remindersOn ? t("settings.on") : t("settings.off")}
        />
      </SettingsGroup>

      <SettingsGroup title={t("settings.group.safety")} tone="danger">
        <SettingsRow href="/emergency" icon={ShieldAlert} label={t("settings.row.emergency")} />
        <SettingsRow href="/settings/sos" icon={PhoneCall} label={t("settings.row.sos")} />
      </SettingsGroup>

      <SignedInOnly>
        <SettingsGroup title={t("settings.group.circle")} tone="warning">
          <SettingsRow href="/circle" icon={Users} label={t("settings.row.family")} />
          <SettingsRow href="/settings/telegram" icon={Send} label={t("settings.row.telegram")} />
        </SettingsGroup>
      </SignedInOnly>

      <SettingsGroup title={t("settings.group.more")}>
        <SettingsRow href="/settings/data" icon={Database} label={t("settings.row.data")} />
        <SettingsRow href="/help" icon={LifeBuoy} label={t("civic.hub.title")} />
        <SettingsRow href="/settings/about" icon={Info} label={t("settings.row.about")} />
      </SettingsGroup>

      <LoadDemoSection />
    </div>
  );
}
