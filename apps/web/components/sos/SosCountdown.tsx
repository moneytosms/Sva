"use client";

import { useT } from "@/lib/i18n/context";
import { WINDOW_MS } from "@/lib/sos/machine";
import styles from "./Sos.module.css";

// The 5 s window: a big number and one big Cancel. The live region says it once; the ticking number is visual only.
export function SosCountdown({ remaining, onCancel }: { remaining: number; onCancel: () => void }) {
  const t = useT();
  return (
    <div className={styles.countdown}>
      <p role="status" className="visually-hidden">
        {t("sos.alert.window", { n: WINDOW_MS / 1000 })}
      </p>
      <p className={styles.status} aria-hidden="true">
        {t("sos.alert.window", { n: remaining })}
      </p>
      <p className={styles.count} aria-hidden="true">
        {remaining}
      </p>
      <button type="button" data-autofocus className={styles.cancel} onClick={onCancel}>
        {t("sos.alert.cancel")}
      </button>
    </div>
  );
}
