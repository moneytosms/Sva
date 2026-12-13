"use client";

import { useT } from "@/lib/i18n/context";

// The mode is never switched from here: the button only opens the setting.
export function DeviceOnlyNotice({ onSettings }: { onSettings: () => void }) {
  const t = useT();
  return (
    <div className="stack">
      <p className="notice">{t("voiceMode.deviceOnly")}</p>
      <button type="button" className="button button-primary" onClick={onSettings}>
        {t("voiceMode.useServer")}
      </button>
    </div>
  );
}
