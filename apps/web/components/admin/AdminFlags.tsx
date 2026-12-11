"use client";

import { useEffect, useRef, useState } from "react";
import {
  type AdminFlag,
  getAdminFlags,
  setAdminFlag,
} from "@/lib/account/admin";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { SkeletonLines } from "@/components/ui/Skeleton";
import styles from "./Admin.module.css";

// Only flags with a label are known to the console; an unknown key shows its raw name.
const FLAG_LABELS: Partial<Record<string, MessageKey>> = {
  donor_circle: "admin.flags.donor_circle",
  telegram_bot: "admin.flags.telegram_bot",
  whatsapp_demo: "admin.flags.whatsapp_demo",
};

export function AdminFlags() {
  const t = useT();
  const [flags, setFlags] = useState<AdminFlag[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [toggleFailed, setToggleFailed] = useState(false);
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
    getAdminFlags(ac.signal).then((r) => {
      if (!live) return;
      if (r.ok) setFlags(r.data.flags);
      else setLoadFailed(true);
    });
    return () => {
      live = false;
      ac.abort();
    };
  }, [attempt]);

  const reload = () => {
    setFlags(null);
    setLoadFailed(false);
    setAttempt((n) => n + 1);
  };

  // The row is only replaced with the server's answer, so a failed change leaves the switch where it was.
  const toggle = (key: string, enabled: boolean) => {
    setBusy(key);
    setToggleFailed(false);
    setAdminFlag(key, enabled).then((r) => {
      if (!mounted.current) return;
      setBusy(null);
      if (r.ok)
        setFlags(
          (prev) =>
            prev?.map((f) => (f.key === r.data.key ? r.data : f)) ?? null,
        );
      else setToggleFailed(true);
    });
  };

  if (loadFailed) {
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

  if (!flags) return <SkeletonLines lines={3} label={t("admin.loading")} />;

  return (
    <>
      <div className={styles.switches}>
        {flags.map((f) => {
          const labelKey = FLAG_LABELS[f.key];
          return (
            <label key={f.key} className={styles.switchRow}>
              <input
                type="checkbox"
                role="switch"
                className={styles.switchInput}
                checked={f.enabled}
                disabled={busy === f.key}
                onChange={(e) => toggle(f.key, e.target.checked)}
              />
              <span>{labelKey ? t(labelKey) : f.key}</span>
            </label>
          );
        })}
      </div>
      <p className={toggleFailed ? "notice" : "hint"} aria-live="polite">
        {toggleFailed ? t("admin.flags.error") : ""}
      </p>
    </>
  );
}
