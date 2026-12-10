"use client";

import { useEffect, useRef } from "react";
import { useT } from "@/lib/i18n/context";
import styles from "./onboarding.module.css";

// A modal dialog makes the shell behind it inert, so keyboard and screen reader users stay in the guide.
export function FirstRunLayer({ children }: { children: React.ReactNode }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d || d.open) return;
    if (typeof d.showModal === "function") d.showModal();
    else d.setAttribute("open", "");
    return () => d.close?.();
  }, []);
  return (
    <dialog ref={ref} className={styles.layer} aria-label={t("onboarding.layer")} onCancel={(e) => e.preventDefault()}>
      {children}
    </dialog>
  );
}
