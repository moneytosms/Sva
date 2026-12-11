"use client";

import { ChevronRight, Globe, Info, type LucideIcon, ShieldAlert, SmartphoneNfc, UserRound, Users, Database } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { AccountSection } from "@/components/account/AccountSection";
import { AyuWelcome } from "@/components/AyuWelcome";
import { DeleteAndReset } from "@/components/DeleteData";
import { ExportProfile } from "@/components/ExportProfile";
import { InstallPrompt } from "@/components/InstallPrompt";
import { ProfileSection } from "@/components/ProfileControls";
import { ServiceStatus } from "@/components/ServiceStatus";
import { PageHeader } from "@/components/shell/AppShell";
import { AreaHelp } from "@/components/ux/AreaHelp";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { CloudSpeechSection } from "@/app/settings/CloudSpeechSection";
import { LanguageSection } from "./LanguageSection";
import { NotificationsSection } from "./NotificationsSection";
import { MovedNotice } from "./MovedNotice";
import { SosContactsSection } from "./SosContactsSection";
import { YourProfile } from "./YourProfile";
import { SignedInOnly } from "@/components/account/SignedInGate";
import { useAccount } from "@/lib/account/useAccount";
import { RemindersSection } from "./RemindersSection";
import { TelegramSection } from "./TelegramSection";
import styles from "./SettingsScreen.module.css";
import { VoiceSection } from "./VoiceSection";

type Tab = "language" | "reminders" | "data" | "account" | "about";

const TABS: { id: Tab; icon: LucideIcon; label: MessageKey }[] = [
  { id: "language", icon: Globe, label: "settings.tab.language" },
  { id: "reminders", icon: SmartphoneNfc, label: "settings.tab.reminders" },
  { id: "data", icon: Database, label: "settings.tab.data" },
  { id: "account", icon: UserRound, label: "settings.tab.account" },
  { id: "about", icon: Info, label: "settings.tab.about" },
];

// Links into this page (for example "Export first" from a delete preview) name a heading that lives in one tab.
const HASH_TAB: Record<string, Tab> = { "#export-heading": "data", "#profile-heading": "data", "#delete-heading": "data" };

function Card({ children }: { children: ReactNode }) {
  return <div className="card glass">{children}</div>;
}

function QuickLink({ href, icon: Icon, title }: { href: string; icon: LucideIcon; title: string }) {
  return (
    <Link href={href} className={`link-card glass ${styles.quick}`}>
      <span className="link-card-icon" aria-hidden="true">
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <span className="link-card-text">
        <span className="row-title">{title}</span>
      </span>
      <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className="link-card-chevron" />
    </Link>
  );
}

// One section at a time: fewer cards to scroll past, and one narrow column so the eye stays in one place.
export function SettingsScreen() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("language");
  const { status } = useAccount();

  useEffect(() => {
    const next = HASH_TAB[window.location.hash];
    if (next) Promise.resolve().then(() => setTab(next));
  }, []);

  const current = TABS.find((x) => x.id === tab) ?? TABS[0];

  return (
    <>
      <PageHeader title={t("settings.title")}>
        <AreaHelp area="settings" />
      </PageHeader>
      <div className={styles.layout}>
        <nav className={styles.nav} aria-label={t("settings.nav")}>
          {TABS.map(({ id, icon: Icon, label }) => (
            <button key={id} type="button" id={`settings-tab-${id}`} className={styles.tab} aria-current={tab === id ? "true" : undefined} onClick={() => setTab(id)}>
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
              <span>{t(label)}</span>
            </button>
          ))}
        </nav>

        <div className={styles.panel} role="region" aria-labelledby={`settings-tab-${current.id}`}>
          {tab === "language" && (
            <>
              <MovedNotice onExport={() => setTab("data")} />
              <Card>
                <YourProfile />
              </Card>
              <Card>
                <LanguageSection />
              </Card>
              <VoiceSection />
              <Card>
                <AyuWelcome />
              </Card>
              <CloudSpeechSection />
            </>
          )}

          {tab === "reminders" && (
            <>
              <Card>
                <RemindersSection />
              </Card>
              <Card>
                <InstallPrompt />
              </Card>

            </>
          )}

          {tab === "data" && (
            <>
              <Card>
                <ProfileSection />
              </Card>
              <Card>
                <ExportProfile />
              </Card>
              <section className={styles.danger} aria-labelledby="settings-danger-heading">
                <h2 id="settings-danger-heading" className="section-heading">
                  {t("settings.danger.heading")}
                </h2>
                <DeleteAndReset />
              </section>
            </>
          )}

          {tab === "account" && (
            <Card>
              {status === "signed_out" && <p>{t("settings.account.signInHint")}</p>}
              <AccountSection embedded />
            </Card>
          )}
          {tab === "account" && (
            <SignedInOnly>
              <Card>
                <NotificationsSection />
              </Card>
              <Card>
                <TelegramSection />
              </Card>
            </SignedInOnly>
          )}

          {tab === "about" && (
            <>
              <div className={styles.links}>
                <QuickLink href="/emergency" icon={ShieldAlert} title={t("settings.link.emergency")} />
                <SignedInOnly>
                  <QuickLink href="/circle" icon={Users} title={t("settings.link.circle")} />
                </SignedInOnly>
                <QuickLink href="/about" icon={Info} title={t("settings.link.about")} />
              </div>
              <Card>
                <SosContactsSection />
              </Card>
              <Card>
                <ServiceStatus />
              </Card>
              <Card>
                <h2 className="section-heading">{t("settings.early.heading")}</h2>
                <p>{t("settings.early.body")}</p>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
