"use client";

import { useT } from "@/lib/i18n/context";

// The mode is never switched from here: the link only opens the setting.
export function DeviceOnlyNotice({ onSettings }: { onSettings: () => void }) {
  const t = useT();
  return (
    <p className="hint">
      {t("voiceMode.deviceOnly")}{" "}
      <a
        href="/settings/processing/"
        onClick={(event) => {
          event.preventDefault();
          onSettings();
        }}
      >
        {t("voiceMode.changeSettings")}
      </a>
    </p>
  );
}
