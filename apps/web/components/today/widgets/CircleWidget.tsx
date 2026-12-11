"use client";

import Link from "next/link";
import { StatusPillList } from "@/components/circle/StatusPill";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";

// Nothing until the account status settles, so signed-in users do not see a signed-out card flash.
export function CircleWidget() {
  const t = useT();
  const { status } = useAccount();
  if (status === "loading") return null;

  return (
    <section className="card glass" aria-label={t("circle.title")}>
      <h3 className="section-heading">{t("circle.title")}</h3>
      {status === "signed_in" ? (
        <>
          <StatusPillList />
          <Link href="/circle" className="button button-glass button-small">
            {t("today.circle.open")}
          </Link>
        </>
      ) : (
        <Link href="/account" className="button button-primary button-small">
          {t("circle.signedOut.action")}
        </Link>
      )}
    </section>
  );
}
