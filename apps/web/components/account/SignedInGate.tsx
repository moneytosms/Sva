"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { LoadingState } from "@/components/ui/StateView";
import { signInHref } from "@/lib/account/returnUrl";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import styles from "./Account.module.css";
import { AyuMark } from "./SignIn";

// Hides signed-in-only UI (nav entries, widgets, buttons) while signed out. Nothing while loading.
export function SignedInOnly({ children }: { children: ReactNode }) {
  return useAccount().status === "signed_in" ? <>{children}</> : null;
}

// A gated page. Signed out it shows one sign-in card that returns to this same URL, invite codes
// in the fragment included, after sign-in.
export function SignedInRoute({ children }: { children: ReactNode }) {
  const t = useT();
  const { status } = useAccount();
  if (status === "loading") return <LoadingState />;
  if (status === "signed_in") return <>{children}</>;
  // Only reached after the account check, so this runs in the browser.
  const here = window.location.pathname + window.location.search + window.location.hash;
  return (
    <div className={styles.column}>
      <div className={styles.shell}>
        <div className={styles.banner}>
          <div className={styles.bannerCopy}>
            <p className={styles.wordmark}>
              sva<span className={styles.wordmarkDot} aria-hidden="true">.</span>
            </p>
            <p className={styles.bannerSubtitle}>{t("account.gate.heading")}</p>
          </div>
          <AyuMark />
        </div>
        <div className={styles.cardBody}>
          <p className={styles.gateCopy}>{t("account.gate.copy")}</p>
          <div className="actions">
            <Link href={signInHref(here)} className="button button-primary">
              {t("account.gate.signIn")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
