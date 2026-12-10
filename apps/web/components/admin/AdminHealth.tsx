"use client";

import { type ReactNode, useEffect, useState } from "react";
import {
  type AdminHealth as Health,
  getAdminHealth,
} from "@/lib/account/admin";
import { useT } from "@/lib/i18n/context";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";

type Load = { data: Health } | { failed: true } | null;

const GB = 1024 ** 3;
const gb = (bytes: number) => (bytes / GB).toFixed(1);

export function AdminHealth() {
  const t = useT();
  const [load, setLoad] = useState<Load>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const ac = new AbortController();
    getAdminHealth(ac.signal).then((r) => {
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

  const h = load.data;
  const hours = Math.floor(h.uptimeSeconds / 3600);
  const minutes = Math.floor((h.uptimeSeconds % 3600) / 60);

  return (
    <>
      <dl className={styles.rows}>
        <Row label={t("admin.health.db")}>
          <State ok={h.db === "ok"} />
        </Row>
        <Row label={t("admin.health.api")}>
          <State ok={h.api === "ok"} />
        </Row>
        <Row label={t("admin.health.uptime")}>
          {t("admin.health.uptimeValue", {
            hours: String(hours),
            minutes: String(minutes),
          })}
        </Row>
        <Row label={t("admin.health.memory")}>
          {t("admin.health.storage", {
            free: gb(h.memory.freeBytes),
            total: gb(h.memory.totalBytes),
          })}
        </Row>
        <Row label={t("admin.health.disk")}>
          {h.disk
            ? t("admin.health.storage", {
                free: gb(h.disk.freeBytes),
                total: gb(h.disk.totalBytes),
              })
            : t("admin.health.notAvailable")}
        </Row>
      </dl>
      <div className="actions">
        <button type="button" className="button button-ghost" onClick={reload}>
          {t("admin.refresh")}
        </button>
      </div>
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

// The dot is decorative; the text carries the status so colour is never the only signal.
function State({ ok }: { ok: boolean }) {
  const t = useT();
  return (
    <span className={styles.state}>
      <span
        className={ok ? styles.dotOk : styles.dotDanger}
        aria-hidden="true"
      />
      {ok ? t("admin.health.ok") : t("admin.health.unavailable")}
    </span>
  );
}
