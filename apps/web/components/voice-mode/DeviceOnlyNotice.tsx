"use client";

import { useT } from "@/lib/i18n/context";

// The mode changes only when the person presses this button.
export function DeviceOnlyNotice({ onUse }: { onUse: () => void }) {
  const t = useT();
  return (
    <div className="card stack">
      <p>{t("voiceMode.deviceOnly")}</p>
      <button type="button" className="button button-primary" onClick={onUse}>
        {t("voiceMode.useServer")}
      </button>
    </div>
  );
}
