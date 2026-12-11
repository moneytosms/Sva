"use client";

import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n/context";
import styles from "./SettingsScreen.module.css";

type Tone = "primary" | "ok" | "warning" | "danger";

// Inset rounded list group, like a phone Settings app.
export function SettingsGroup({ children, title, tone = "primary" }: { children: ReactNode; title?: string; tone?: Tone }) {
  return (
    <section className={`${styles.section} ${styles[tone]}`} aria-label={title}>
      {title && (
        <h2 className={styles.groupTitle} aria-hidden="true">
          {title}
        </h2>
      )}
      <ul className={styles.group}>{children}</ul>
    </section>
  );
}

export function SettingsRow({ href, icon: Icon, label, value }: { href: string; icon: LucideIcon; label: string; value?: string }) {
  return (
    <li>
      <Link href={href} transitionTypes={["nav-forward"]} className={styles.row}>
        <span className={styles.icon} aria-hidden="true">
          <Icon size={18} strokeWidth={1.75} />
        </span>
        <span className={styles.label}>{label}</span>
        {value && <span className={styles.value}>{value}</span>}
        <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" className={styles.chevron} />
      </Link>
    </li>
  );
}

// Detail page frame: back to the root list, one h1, then the section cards.
export function SettingsDetail({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  return (
    <div className={styles.detail}>
      <header className={styles.bar}>
        <Link href="/settings" transitionTypes={["nav-back"]} className={styles.back} aria-label={t("settings.back")}>
          <ChevronLeft size={22} strokeWidth={1.75} aria-hidden="true" />
        </Link>
        <h1 className={styles.title}>{title}</h1>
      </header>
      <div className={styles.panel}>{children}</div>
    </div>
  );
}

// A section card. `quiet` hides the section's own heading when it only repeats the page title (it stays for screen readers).
export function SettingsCard({ children, quiet }: { children: ReactNode; quiet?: boolean }) {
  return <div className={`${styles.card} ${quiet ? styles.quiet : ""}`}>{children}</div>;
}
