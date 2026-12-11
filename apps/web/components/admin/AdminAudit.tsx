"use client";

import { useEffect, useRef, useState } from "react";
import {
  type AdminAudit as AuditPage,
  getAdminAudit,
} from "@/lib/account/admin";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDateTime } from "@/lib/i18n/t";
import type { MessageKey } from "@/lib/i18n/messages";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";

type Item = AuditPage["items"][number];
type Page =
  { items: Item[]; nextCursor: string | null } | { failed: true } | null;

const OUTCOME_KEY: Record<Item["outcome"], MessageKey> = {
  ok: "admin.audit.outcome.ok",
  denied: "admin.audit.outcome.denied",
  error: "admin.audit.outcome.error",
};

export function AdminAudit() {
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
    getAdminAudit(null, ac.signal).then((r) => {
      if (!live) return;
      setPage(
        r.ok
          ? { items: r.data.items, nextCursor: r.data.nextCursor }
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
    getAdminAudit(cursor).then((r) => {
      if (!mounted.current) return;
      setMoreBusy(false);
      if (r.ok) {
        setPage((prev) =>
          prev && !("failed" in prev)
            ? {
                items: [...prev.items, ...r.data.items],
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

  if (page.items.length === 0)
    return <p className="hint">{t("admin.audit.empty")}</p>;

  return (
    <>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t("admin.audit.time")}</th>
              <th scope="col">{t("admin.audit.action")}</th>
              <th scope="col">{t("admin.audit.outcome")}</th>
              <th scope="col">{t("admin.audit.item")}</th>
            </tr>
          </thead>
          <tbody>
            {page.items.map((i) => (
              <tr key={i.id}>
                <td>{formatDateTime(i.at, locale)}</td>
                <td>
                  <code>{i.action}</code>
                </td>
                <td>{t(OUTCOME_KEY[i.outcome])}</td>
                <td>
                  {i.resourceType
                    ? [i.resourceType, i.resourceId].filter(Boolean).join(" ")
                    : t("admin.audit.none")}
                </td>
              </tr>
            ))}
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
