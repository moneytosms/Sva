"use client";

import Link from "next/link";
import { useProfiles } from "@/components/ProfileProvider";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";

// One-time upgrade notice (ADR 0016). Moved profiles are hidden until sign-in, so Export goes to sign-in
// when signed out, otherwise to the Profiles and data tab where the per-profile export lives.
export function MovedNotice({ onExport }: { onExport: () => void }) {
  const t = useT();
  const { movedNotice, dismissMovedNotice } = useProfiles();
  const { status } = useAccount();
  if (movedNotice.length === 0) return null;
  return (
    <div className="card glass" role="status">
      <p>{t("settings.moved.text", { names: movedNotice.join(", ") })}</p>
      <div className="actions">
        {status === "signed_in" ? (
          <button type="button" className="button" onClick={onExport}>
            {t("settings.moved.export")}
          </button>
        ) : (
          <Link href="/account" className="button">
            {t("settings.moved.export")}
          </Link>
        )}
        <button type="button" className="button" onClick={() => void dismissMovedNotice()}>
          {t("settings.moved.ok")}
        </button>
      </div>
    </div>
  );
}
