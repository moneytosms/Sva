"use client";

import { ClipboardCheck, Megaphone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EligibilityCheck } from "@/components/blood/EligibilityCheck";
import { NeverPay } from "@/components/blood/NeverPay";
import { Pointers } from "@/components/blood/Pointers";
import styles from "@/components/blood/blood.module.css";
import { useAccount } from "@/lib/account/useAccount";
import { PageHeader } from "@/components/shell/AppShell";
import { BLOOD_HUB_ITEMS } from "@/lib/blood/hub";
import { useT } from "@/lib/i18n/context";

// Client page: the heading and copy come from the catalog in the active locale. Static export safe.
export default function BloodPage() {
  const t = useT();
  const status = useAccount().status;
  const signedIn = status === "signed_in";
  const [checking, setChecking] = useState(false);
  return (
    <>
      <PageHeader title={t("blood.title")} />
      <div className="stack">
        {checking ? (
          <EligibilityCheck onExit={() => setChecking(false)} />
        ) : (
          <>
            <div className={styles.tiles}>
              <button type="button" className={styles.tile} onClick={() => setChecking(true)}>
                <span className={styles.tileIcon}>
                  <ClipboardCheck size={28} strokeWidth={1.75} aria-hidden="true" />
                </span>
                {t("blood.check.title")}
              </button>
              {BLOOD_HUB_ITEMS.filter((i) => signedIn || !i.needsAccount).map((i) => (
                <Link key={i.key} href={i.href} className={styles.tile}>
                  <span className={styles.tileIcon}>
                    <Megaphone size={28} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  {t(i.titleKey)}
                </Link>
              ))}
            </div>
            {status === "signed_out" ? (
              // A hint, not locked tiles: ADR 0016 keeps signed-in features hidden; the lead chose this one line (#445).
              <section className="card glass">
                <p>{t("bloodCompose.signedOut.body")}</p>
                <div className="actions">
                  <Link href="/blood/ask" className="button button-primary">
                    {t("bloodCompose.signedOut.action")}
                  </Link>
                </div>
              </section>
            ) : null}
            <NeverPay />
            <Pointers />
          </>
        )}
      </div>
    </>
  );
}
