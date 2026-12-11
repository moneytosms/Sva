"use client";

import { Sos } from "@/components/sos/Sos";
import styles from "@/components/sos/Sos.module.css";

// SOS on Today (#158). Hash entry points `#sos` and `#emergency` are handled here, so app/page.tsx stays untouched.
export function SosSlot() {
  return (
    <div className={styles.slot}>
      <Sos hash />
    </div>
  );
}
