"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { OfflineState } from "@/components/ui/StateView";
import { useT } from "@/lib/i18n/context";
import { isNative } from "@/lib/platform/runtime";

function subscribe(change: () => void) {
  window.addEventListener("online", change);
  window.addEventListener("offline", change);
  return () => {
    window.removeEventListener("online", change);
    window.removeEventListener("offline", change);
  };
}

function browserStatus() {
  if (!navigator.onLine) return "offline";
  return "serviceWorker" in navigator ? "online" : "unsupported";
}

export function OfflineShellStatus() {
  const t = useT();
  const status = useSyncExternalStore(subscribe, browserStatus, () => "online");
  const [registrationFailed, setRegistrationFailed] = useState(false);

  useEffect(() => {
    if (isNative() || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    let active = true;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      if (active && navigator.onLine) setRegistrationFailed(true);
    });
    return () => { active = false; };
  }, []);

  if (status === "offline") {
    return (
      <>
        <OfflineState works={[t("shell.nav.today"), t("shell.nav.medicines"), t("shell.nav.visits"), t("shell.nav.history")]} />
        <p className="hint">{t("settings.offline.noNetwork")}</p>
      </>
    );
  }
  if (!isNative() && process.env.NODE_ENV === "production" && (status === "unsupported" || registrationFailed)) {
    return <p role="status" className="hint">{t("settings.offline.prepareFailed")}</p>;
  }
  return null;
}
