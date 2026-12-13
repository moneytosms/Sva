"use client";

import Link from "next/link";
import { canLoadAdmin } from "@/lib/account/admin";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import { PageHeader } from "@/components/shell/AppShell";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";
import { AdminAccounts } from "./AdminAccounts";
import { AdminAudit } from "./AdminAudit";
import { AdminDelivery } from "./AdminDelivery";
import { AdminFlags } from "./AdminFlags";
import { AdminHealth } from "./AdminHealth";
import { AdminInvite } from "./AdminInvite";
import { AdminProviders } from "./AdminProviders";

// Non-admins see a plain not-found page, and no admin section mounts, so no admin API is called.
export function AdminConsole() {
  const t = useT();
  const account = useAccount();

  if (account.status === "loading")
    return <SkeletonLines lines={4} label={t("admin.loading")} />;

  if (!canLoadAdmin(account.status, account.user)) {
    return (
      <>
        <PageHeader title={t("admin.notFound.title")} />
        <p>
          <Link href="/" className="button button-primary">
            {t("admin.notFound.home")}
          </Link>
        </p>
      </>
    );
  }

  return (
    <>
      <PageHeader title={t("admin.title")} />
      <div className={styles.grid}>
        <section className="card glass" aria-labelledby="admin-health-title">
          <h2 id="admin-health-title">{t("admin.section.health")}</h2>
          <AdminHealth />
        </section>
        <section className="card glass" aria-labelledby="admin-delivery-title">
          <h2 id="admin-delivery-title">{t("admin.section.delivery")}</h2>
          <AdminDelivery />
        </section>
        <section className="card glass" aria-labelledby="admin-flags-title">
          <h2 id="admin-flags-title">{t("admin.section.flags")}</h2>
          <AdminFlags />
        </section>
        <section className={`card glass ${styles.wide}`} aria-labelledby="admin-providers-title">
          <h2 id="admin-providers-title">{t("admin.providers.title")}</h2>
          <AdminProviders />
        </section>
        <section className="card glass" aria-labelledby="admin-invite-title">
          <h2 id="admin-invite-title">{t("admin.section.invite")}</h2>
          <AdminInvite />
        </section>
        <section
          className={`card glass ${styles.wide}`}
          aria-labelledby="admin-accounts-title"
        >
          <h2 id="admin-accounts-title">{t("admin.section.accounts")}</h2>
          <AdminAccounts />
        </section>
        <section
          className={`card glass ${styles.wide}`}
          aria-labelledby="admin-audit-title"
        >
          <h2 id="admin-audit-title">{t("admin.section.audit")}</h2>
          <AdminAudit />
        </section>
      </div>
    </>
  );
}
