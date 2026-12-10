"use client";

import { type ReactNode, useEffect, useState } from "react";
import {
  type AdminOutboxStats,
  getAdminOutboxStats,
} from "@/lib/account/admin";
import { useLocale, useT } from "@/lib/i18n/context";
import { formatDateTime } from "@/lib/i18n/t";
import type { MessageKey } from "@/lib/i18n/messages";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";

type Load = { data: AdminOutboxStats } | { failed: true } | null;

const STATUSES = [
  ["pending", "admin.delivery.status.pending"],
  ["sending", "admin.delivery.status.sending"],
  ["sent", "admin.delivery.status.sent"],
  ["failed", "admin.delivery.status.failed"],
  ["dead", "admin.delivery.status.dead"],
  ["cancelled", "admin.delivery.status.cancelled"],
] as const satisfies readonly (readonly [string, MessageKey])[];
const CHANNELS = [
  ["telegram", "admin.delivery.channel.telegram"],
  ["push", "admin.delivery.channel.push"],
  ["email", "admin.delivery.channel.email"],
  ["whatsapp", "admin.delivery.channel.whatsapp"],
  ["sms", "admin.delivery.channel.sms"],
] as const satisfies readonly (readonly [string, MessageKey])[];

export function AdminDelivery() {
  const t = useT();
  const locale = useLocale();
  const [load, setLoad] = useState<Load>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const ac = new AbortController();
    getAdminOutboxStats(ac.signal).then((r) => {
      if (!live) return;
      setLoad(r.ok ? { data: r.data } : { failed: true });
    });
    return () => {
      live = false;
      ac.abort();
    };
  }, [attempt]);

  const reload = () => {
    setLoad(null);
    setAttempt((n) => n + 1);
  };

  if (!load) return <SkeletonLines lines={4} label={t("admin.loading")} />;

  if ("failed" in load) {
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

  const s = load.data;
  const setup: { key: MessageKey; ok: boolean }[] = s.channels
    ? [
        { key: "admin.delivery.setup.push", ok: s.channels.push },
        { key: "admin.delivery.setup.telegram", ok: s.channels.telegram },
        {
          key: "admin.delivery.setup.whatsappDemo",
          ok: s.channels.whatsappDemo,
        },
      ]
    : [];

  return (
    <>
      <dl className={styles.rows}>
        <Row label={t("admin.delivery.oldest")}>
          {s.oldestPendingAt
            ? formatDateTime(s.oldestPendingAt, locale)
            : t("admin.delivery.none")}
        </Row>
      </dl>

      <h3 className={styles.subhead}>{t("admin.delivery.byStatus")}</h3>
      <dl className={styles.tiles}>
        {STATUSES.map(([status, key]) => (
          <div key={status} className={styles.tile}>
            <dt>{t(key)}</dt>
            <dd>{s.byStatus[status]}</dd>
          </div>
        ))}
      </dl>

      <h3 className={styles.subhead}>{t("admin.delivery.byChannel")}</h3>
      <dl className={styles.tiles}>
        {CHANNELS.map(([channel, key]) => (
          <div key={channel} className={styles.tile}>
            <dt>{t(key)}</dt>
            <dd>{s.byChannel[channel]}</dd>
          </div>
        ))}
      </dl>

      {s.channels && (
        <>
          <h3 className={styles.subhead}>{t("admin.delivery.setup")}</h3>
          <dl className={styles.rows}>
            {setup.map((item) => (
              <Row key={item.key} label={t(item.key)}>
                {item.ok
                  ? t("admin.delivery.setUp")
                  : t("admin.delivery.notSetUp")}
              </Row>
            ))}
          </dl>
        </>
      )}
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
