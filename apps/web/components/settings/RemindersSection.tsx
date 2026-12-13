"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { onAppResume } from "@/lib/platform/lifecycle";
import { type PermissionState, type ReminderPermissions, reminderScheduler } from "@/lib/platform/reminders";
import { isNative } from "@/lib/platform/runtime";

const STATE: Record<PermissionState, MessageKey> = {
  granted: "reminders.settings.stateGranted",
  denied: "reminders.settings.stateDenied",
  prompt: "reminders.settings.statePrompt",
  unsupported: "reminders.settings.stateUnsupported",
};

// Closed-app dose reminders (#185). Device state only (no profile data), so no session guard is needed.
export function RemindersSection() {
  const t = useT();
  const native = isNative();
  const [perm, setPerm] = useState<ReminderPermissions | null>(null);
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(() => {
    reminderScheduler()
      .permissions()
      .then(
        (p) => {
          setPerm(p);
          setFailed(false);
        },
        () => setFailed(true),
      );
  }, []);

  // Returning from the Android settings screen is a resume, so the state refreshes by itself.
  useEffect(() => {
    if (!native) return;
    refresh();
    return onAppResume(refresh);
  }, [native, refresh]);

  const exactLate = perm !== null && perm.exactAlarm !== "granted" && perm.exactAlarm !== "unsupported";

  return (
    <section aria-labelledby="reminders-heading">
      <h2 id="reminders-heading" className="section-heading">
        {t("reminders.settings.heading")}
      </h2>
      {!native ? (
        <p className="hint">{t("reminders.settings.webOnly")}</p>
      ) : (
        <>
          <p>{t("reminders.settings.intro")}</p>
          <p className="hint">{t("reminders.settings.window")}</p>
          {failed && (
            <div role="alert">
              <p className="hint">{t("reminders.settings.failed")}</p>
              <button type="button" className="button button-glass" onClick={refresh}>
                {t("readings.retry")}
              </button>
            </div>
          )}
          {perm && (
            <>
              <p>{t("reminders.settings.notifications", { state: t(STATE[perm.notifications]) })}</p>
              <p>{t("reminders.settings.exact", { state: t(STATE[perm.exactAlarm]) })}</p>
              {perm.notifications === "denied" && (
                <p className="hint" role="status">
                  {t("reminders.settings.notificationsOff")}
                </p>
              )}
              {exactLate && (
                <>
                  <p className="hint">{t("reminders.settings.explainExact")}</p>
                  <button type="button" className="button button-primary" onClick={() => void reminderScheduler().requestExactAlarm().then(refresh, () => setFailed(true))}>
                    {t("reminders.settings.allowExact")}
                  </button>
                  <p className="hint" role="status">
                    {t("reminders.settings.late")}
                  </p>
                </>
              )}
            </>
          )}
          <p className="hint">{t("reminders.settings.battery")}</p>
        </>
      )}
    </section>
  );
}
