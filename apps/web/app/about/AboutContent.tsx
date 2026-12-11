"use client";

import { BookOpenCheck, Bell, CodeXml, HardDrive, Languages, type LucideIcon, Mic, ShieldCheck } from "lucide-react";
import Link from "next/link";
import styles from "./about.module.css";
import { PageHeader } from "@/components/shell/AppShell";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";

const BUILT: { id: string; icon: LucideIcon; titleKey: MessageKey; textKey: MessageKey }[] = [
  { id: "consent", icon: Mic, titleKey: "about.built.consent.title", textKey: "about.built.consent.text" },
  { id: "trust", icon: BookOpenCheck, titleKey: "about.built.trust.title", textKey: "about.built.trust.text" },
  { id: "device", icon: HardDrive, titleKey: "about.built.device.title", textKey: "about.built.device.text" },
  { id: "india", icon: Languages, titleKey: "about.built.india.title", textKey: "about.built.india.text" },
];

const LIMITS: { id: string; icon: LucideIcon; textKey: MessageKey }[] = [
  { id: "early", icon: ShieldCheck, textKey: "about.limits.early" },
  { id: "notDoctor", icon: ShieldCheck, textKey: "about.limits.notDoctor" },
  { id: "speech", icon: Mic, textKey: "about.limits.speech" },
  { id: "reminders", icon: Bell, textKey: "about.limits.reminders" },
];

export function AboutContent() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("about.title")} />
      <h2 className="section-heading about-heading">{t("about.built.heading")}</h2>
      <ul className="welcome-steps about-grid">
        {BUILT.map(({ id, icon: Icon, titleKey, textKey }) => (
          <li key={id} className="welcome-step">
            <span className="welcome-step-icon" aria-hidden="true">
              <Icon size={20} strokeWidth={1.75} />
            </span>
            <span className="row-title">{t(titleKey)}</span>
            <span className="row-meta">{t(textKey)}</span>
          </li>
        ))}
      </ul>

      <div className={styles.column}>
        <section className="card glass" aria-labelledby="limits-heading">
          <h2 id="limits-heading" className="section-heading">
            {t("about.limits.heading")}
          </h2>
          <ul className="icon-list">
            {LIMITS.map(({ id, icon: Icon, textKey }) => (
              <li key={id}>
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>{t(textKey)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Plain text, not a link: the built client makes no request to, and links no, third-party host (privacy gate). */}
      <p className="hint about-source">
        <CodeXml size={14} strokeWidth={1.75} aria-hidden="true" />
        {t("about.source")}
      </p>

      <div className="actions">
        <Link href="/" className="button button-glass">
          {t("about.back")}
        </Link>
      </div>
    </>
  );
}
