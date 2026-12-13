"use client";

import { Activity, Check, ClipboardList, FileText, Inbox, Info, Settings, ShieldAlert, Users } from "lucide-react";
import Link from "next/link";
import { useT } from "@/lib/i18n/context";
import { useAccount } from "@/lib/account/useAccount";
import { useCanSwitchProfiles, useProfiles } from "../ProfileProvider";
import { Sheet } from "../ui/Sheet";
import styles from "./ShellExtras.module.css";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

type Props = {
  onClose: () => void;
};

export function ProfileSwitcherSheet({ onClose }: Props) {
  const { profiles, active, switchProfile } = useProfiles();
  const canSwitch = useCanSwitchProfiles();
  const { status } = useAccount();
  const t = useT();

  const destinations = [
    { href: "/inbox", label: t("inbox.title"), icon: Inbox },
    { href: "/documents", label: t("documents.title"), icon: FileText },
    { href: "/readings", label: t("readings.title"), icon: Activity },
    { href: "/circle", label: t("circle.title"), icon: Users },
    { href: "/emergency", label: t("visit.emergency.heading"), icon: ShieldAlert },
    { href: "/summary", label: t("shell.records.summaryTitle"), icon: ClipboardList },
    { href: "/settings", label: t("account.settings.title"), icon: Settings },
    { href: "/about", label: t("shell.nav.about"), icon: Info },
  ] as const;
  // Gated features are hidden, not locked, while signed out (ADR 0016).
  const shown = destinations.filter((d) => status === "signed_in" || d.href !== "/circle");

  const handleSelect = (id: string) => {
    if (id !== active?.id) {
      void switchProfile(id);
    }
    onClose();
  };

  return (
    <Sheet title={t("shell.profile.default")} onClose={onClose}>
      {canSwitch && (
        <section className={styles.section} aria-label={t("shell.profile.default")}>
          <p className={styles.sectionLabel}>{t("shell.profile.default")}</p>
          <div className={styles.profileList}>
            {profiles.map((p) => {
              const isCurrent = p.id === active?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={isCurrent ? `${styles.profileItem} ${styles.profileItemActive}` : styles.profileItem}
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => handleSelect(p.id)}
                >
                  <span className="avatar" aria-hidden="true">
                    {initials(p.displayName)}
                  </span>
                  <span className={styles.profileMeta}>
                    <span className={styles.profileName}>{p.displayName}</span>
                    <span className={styles.profileRelation}>{p.relation}</span>
                  </span>
                  {isCurrent && (
                    <span className={styles.activeBadge}>
                      <Check size={16} strokeWidth={2} aria-hidden="true" />
                      {t("shell.profile.active")}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className={styles.section} aria-label={t("shell.more.title")}>
        <p className={styles.sectionLabel}>{t("shell.more.title")}</p>
        <nav className={styles.linksGrid} aria-label={t("shell.more.title")}>
          {shown.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={styles.linkCard} onClick={onClose}>
              <span className={styles.linkCardIcon} aria-hidden="true">
                <Icon size={18} strokeWidth={1.75} />
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </section>
    </Sheet>
  );
}
