"use client";

import { useEffect, useRef, useState } from "react";
import {
  type AdminAccounts as AccountsPage,
  getAdminAccounts,
} from "@/lib/account/admin";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDateTime } from "@/lib/i18n/t";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";

type Item = AccountsPage["accounts"][number];
type Page =
  { accounts: Item[]; nextCursor: string | null } | { failed: true } | null;

export function AdminAccounts() {
  const t = useT();
  const locale = useLocale();
  const [page, setPage] = useState<Page>(null);
  const [attempt, setAttempt] = useState(0);
  const [moreBusy, setMoreBusy] = useState(false);
  const [moreFailed, setMoreFailed] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    const ac = new AbortController();
    getAdminAccounts(null, ac.signal).then((r) => {
      if (!live) return;
      setPage(
        r.ok
          ? { accounts: r.data.accounts, nextCursor: r.data.nextCursor }
          : { failed: true },
      );
    });
    return () => {
      live = false;
      ac.abort();
    };
  }, [attempt]);

  const reload = () => {
    setPage(null);
    setAttempt((n) => n + 1);
  };

  const loadMore = (cursor: string) => {
    setMoreBusy(true);
    setMoreFailed(false);
    getAdminAccounts(cursor).then((r) => {
      if (!mounted.current) return;
      setMoreBusy(false);
      if (r.ok) {
        setPage((prev) =>
          prev && !("failed" in prev)
            ? {
                accounts: [...prev.accounts, ...r.data.accounts],
                nextCursor: r.data.nextCursor,
              }
            : prev,
        );
      } else {
        setMoreFailed(true);
      }
    });
  };

  if (!page) return <SkeletonLines lines={4} label={t("admin.loading")} />;

  if ("failed" in page) {
    return (
      <>
        <p className="notice" role="alert">
          {t("admin.error.load")}
        </p>
        <button type="button" className="button button-ghost" onClick={reload}>
          {t("admin.retry")}
        </button>
      </>
    );
  }

  if (page.accounts.length === 0)
    return <p className="hint">{t("admin.accounts.empty")}</p>;

  return (
    <>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t("admin.accounts.email")}</th>
              <th scope="col">{t("admin.accounts.role")}</th>
              <th scope="col">{t("admin.accounts.joined")}</th>
              <th scope="col">{t("admin.accounts.channels")}</th>
              <th scope="col">{t("admin.accounts.status")}</th>
            </tr>
          </thead>
          <tbody>
            {page.accounts.map((a) => {
              const channels: string[] = [];
              if (a.channels.telegram)
                channels.push(t("admin.delivery.channel.telegram"));
              if (a.channels.push)
                channels.push(t("admin.delivery.channel.push"));
              return (
                <tr key={a.id}>
                  <td>{a.email}</td>
                  <td>
                    {a.role === "admin"
                      ? t("admin.role.admin")
                      : t("admin.role.user")}
                  </td>
                  <td>{formatDateTime(a.createdAt, locale)}</td>
                  <td>
                    {channels.length > 0
                      ? channels.join(", ")
                      : t("admin.accounts.none")}
                  </td>
                  <td>
                    {a.banned
                      ? t("admin.accounts.blocked")
                      : t("admin.accounts.active")}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {moreFailed && (
        <p className="notice" role="alert">
          {t("admin.error.load")}
        </p>
      )}
      {page.nextCursor && (
        <div className="actions">
          <button
            type="button"
            className="button button-ghost"
            disabled={moreBusy}
            onClick={() => loadMore(page.nextCursor as string)}
          >
            {t("admin.more")}
          </button>
        </div>
      )}
    </>
  );
}
