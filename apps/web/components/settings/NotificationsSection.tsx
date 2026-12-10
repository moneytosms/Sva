"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import {
  currentPushState,
  disablePush,
  enablePush,
  getRegistration,
  pushConfigured,
  pushSupport,
} from "@/lib/platform/push";

type View =
  | "loading"
  | "native"
  | "devBuild"
  | "unsupported"
  | "needsInstall"
  | "denied"
  | "notConfigured"
  | "off"
  | "on";

// Web Push switch (#152). Device state only, so no session guard is needed. Permission is requested only from a click.
export function NotificationsSection() {
  const t = useT();
  const { status } = useAccount();
  const [view, setView] = useState<View>("loading");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (status !== "signed_in") return;
    let live = true;
    void (async () => {
      if (pushSupport() === "native") return setView("native");
      const reg = await getRegistration().catch(() => null);
      if (!live) return;
      if (!reg) return setView("devBuild");
      const support = pushSupport();
      if (support === "unsupported") return setView("unsupported");
      if (support === "needs_install") return setView("needsInstall");
      if (support === "denied") return setView("denied");
      const configured = await pushConfigured().catch(() => true);
      if (!live) return;
      if (!configured) return setView("notConfigured");
      const state = await currentPushState().catch(() => ({
        on: false,
        subscriptionId: null,
      }));
      if (!live) return;
      setView(state.on ? "on" : "off");
    })();
    return () => {
      live = false;
    };
  }, [status]);

  if (status !== "signed_in" && status !== "signed_out") return null;

  async function turnOn() {
    setBusy(true);
    setFailed(false);
    const result = await enablePush();
    setBusy(false);
    switch (result.status) {
      case "on":
        return setView("on");
      case "denied":
        return setView("denied");
      case "not_configured":
        return setView("notConfigured");
      case "failed":
        return setFailed(true);
    }
  }

  async function turnOff() {
    setBusy(true);
    setFailed(false);
    const result = await disablePush();
    setBusy(false);
    if (result.status === "off") return setView("off");
    setFailed(true);
  }

  const messages: Partial<Record<View, MessageKey>> = {
    native: "notifications.native",
    devBuild: "notifications.devBuild",
    unsupported: "notifications.unsupported",
    denied: "notifications.denied",
    notConfigured: "notifications.notConfigured",
  };
  const textKey = messages[view];

  return (
    <section aria-labelledby="notifications-heading">
      <h2 id="notifications-heading" className="section-heading">
        {t("notifications.heading")}
      </h2>
      {status === "signed_out" && (
        <p className="hint">{t("notifications.signedOut")}</p>
      )}
      {status === "signed_in" && (
        <>
          {textKey && <p className="hint">{t(textKey)}</p>}
          {view === "needsInstall" && (
            <p className="hint">
              {t("notifications.needsInstall")}{" "}
              <Link href="/install">{t("notifications.installLink")}</Link>
            </p>
          )}
          {(view === "off" || view === "on") && (
            <>
              {view === "off" && (
                <p className="hint">{t("notifications.explain")}</p>
              )}
              {view === "off" ? (
                <button
                  type="button"
                  className="button button-primary"
                  disabled={busy}
                  onClick={() => void turnOn()}
                >
                  {t("notifications.turnOn")}
                </button>
              ) : (
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={() => void turnOff()}
                >
                  {t("notifications.turnOff")}
                </button>
              )}
            </>
          )}
          <p className="hint" aria-live="polite" role="status">
            {busy && t("notifications.working")}
            {!busy && view === "on" && t("notifications.on")}
            {!busy && view === "off" && t("notifications.off")}
            {!busy && failed && t("notifications.failed")}
          </p>
        </>
      )}
    </section>
  );
}
