"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import { tap } from "@/lib/platform/haptics";
import { HOLD_MS } from "@/lib/sos/machine";
import styles from "./Sos.module.css";
import type { SosController } from "./useSos";

// Pointer: press and hold 2 s. Keyboard and assistive tech: a click with detail 0 opens the confirm step instead.
export function SosButton({ sos }: { sos: SosController }) {
  const t = useT();
  // Signed out nothing reaches family (ADR 0016), so the hint does not promise it.
  const signedIn = useAccount().status === "signed_in";
  const descId = useId();
  const [tapped, setTapped] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const { state, now, dispatch } = sos;
  const holding = state.phase === "holding";
  const left = holding ? Math.max(0, Math.ceil((HOLD_MS - (now - state.startedAt)) / 1000)) : 0;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const end = () => {
    if (!holding) return;
    dispatch({ type: "holdEnd" });
    // Released early: show the hint for a moment. A completed hold opens the screen instead.
    if (Date.now() - state.startedAt < HOLD_MS) {
      setTapped(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setTapped(false), 3000);
    } else {
      void tap();
    }
  };

  return (
    <span className={styles.holdWrap}>
      <button
        type="button"
        className={styles.sosButton}
        data-holding={holding}
        aria-describedby={descId}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          setTapped(false);
          dispatch({ type: "holdStart" });
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (e.detail === 0) dispatch({ type: "openConfirm" });
        }}
      >
        <svg className={styles.ring} viewBox="0 0 40 40" aria-hidden="true">
          <circle className={styles.ringTrack} cx="20" cy="20" r="18" pathLength={100} />
          <circle className={styles.ringFill} cx="20" cy="20" r="18" pathLength={100} />
        </svg>
        {t("sos.button")}
        {holding && <span className={styles.counter}>{t("sos.button.counter", { n: left })}</span>}
      </button>
      <span id={descId} className="visually-hidden">
        {t(signedIn ? "sos.button.description" : "sos.button.descriptionLocal")}
      </span>
      {tapped && (
        <span role="status" className={styles.tapHint}>
          {t("sos.button.hint")}
        </span>
      )}
    </span>
  );
}
