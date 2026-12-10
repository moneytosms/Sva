"use client";

import Link from "next/link";
import { EligibilityCheck } from "@/components/blood/EligibilityCheck";
import { NeverPay } from "@/components/blood/NeverPay";
import { Pointers } from "@/components/blood/Pointers";
import { PageHeader } from "@/components/shell/AppShell";
import { BLOOD_HUB_ITEMS } from "@/lib/blood/hub";
import { useT } from "@/lib/i18n/context";

// Client page: the heading and copy come from the catalog in the active locale. Static export safe.
export default function BloodPage() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("blood.title")} />
      <div className="stack">
        <EligibilityCheck />
        <NeverPay />
        <Pointers />
        {BLOOD_HUB_ITEMS.length > 0 && (
          <section className="card glass" aria-labelledby="blood-hub">
            <h2 className="section-heading" id="blood-hub">
              {t("blood.hub.title")}
            </h2>
            <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {BLOOD_HUB_ITEMS.map((i) => (
                <li key={i.key}>
                  <Link href={i.href}>
                    <strong>{t(i.titleKey)}</strong>
                  </Link>
                  <p className="hint">{t(i.bodyKey)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
