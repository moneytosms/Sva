"use client";

import { ArrowRight, ClipboardList, HeartPulse, MapPin, ScrollText, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/shell/AppShell";
import styles from "@/components/civic/civic.module.css";
import { ScreenCustomizer } from "@/components/customize/ScreenCustomizer";
import { CIVIC_HUB_ITEMS } from "@/lib/civic/hub";
import { useT } from "@/lib/i18n/context";
import { useScreenLayout, visibleIds } from "@/lib/layout/screenLayout";

const icons = { scam: ShieldAlert, report: ClipboardList, blood: HeartPulse, places: MapPin, schemes: ScrollText };

export default function HelpPage() {
  const t = useT();
  const layout = useScreenLayout("help");
  const shown = visibleIds(layout).flatMap((id) => CIVIC_HUB_ITEMS.filter((item) => item.key === id));
  return (
    <>
      <PageHeader title={t("civic.hub.title")}>
        <ScreenCustomizer screen="help" layout={layout} />
      </PageHeader>
      <div className={styles.tiles}>
        {shown.map(({ key, href, titleKey, bodyKey }) => {
          const Icon = icons[key];
          return (
            <Link key={key} href={href} className={`card glass ${styles.tile}`}>
              <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
              <h2>{t(titleKey)}</h2>
              <p className="muted">{t(bodyKey)}</p>
              <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </>
  );
}
