"use client";

import { Expand } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/context";
import { useProfiles, useSession } from "../ProfileProvider";
import styles from "./VoiceMode.module.css";

const VoiceMode = dynamic(() => import("./VoiceMode").then((m) => m.VoiceMode), { ssr: false });

// The mode lives in the address (?voice=1), so a reload and a deep link keep it and nothing is stored.
const listeners = new Set<() => void>();
const changed = () => {
  for (const fn of listeners) fn();
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("popstate", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("popstate", fn);
  };
};
const inUrl = () => new URLSearchParams(window.location.search).get("voice") === "1";
const addressFor = (open: boolean) => {
  const url = new URL(window.location.href);
  if (open) url.searchParams.set("voice", "1");
  else url.searchParams.delete("voice");
  return url;
};
const marked = () => Boolean((window.history.state as { svaVoice?: boolean } | null)?.svaVoice);
const never = () => () => {};

// Voice mode takes its own history entry, so Back returns to the app instead of leaving it.
function enter(): void {
  window.history.pushState({ svaVoice: true }, "", addressFor(true));
  changed();
}

export function VoiceModeToggle() {
  const { active, voiceLocale } = useProfiles();
  const session = useSession();
  const router = useRouter();
  const t = useT();
  const open = useSyncExternalStore(subscribe, inUrl, () => false);
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const shown = open && !!active;

  // A deep link has no app entry underneath; add one so Back stays inside the app.
  useEffect(() => {
    if (!shown || marked()) return;
    window.history.replaceState(window.history.state, "", addressFor(false));
    enter();
  }, [shown]);

  const exit = (path?: string) => {
    if (path) {
      const href = path.endsWith("/") || path.includes("?") ? path : `${path}/`;
      if (marked()) router.replace(href);
      else router.push(href);
      // The router updates the address later; drop the flag now so the overlay closes at once.
      window.history.replaceState(window.history.state, "", addressFor(false));
      changed();
    } else if (marked()) window.history.back();
    else {
      window.history.replaceState(window.history.state, "", addressFor(false));
      changed();
    }
  };

  const button = (className: string) => (
    <button type="button" className={className} disabled={!active} aria-label={t("voiceMode.toggle")} title={t("voiceMode.toggle")} onClick={enter}>
      <Expand size={20} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );

  return (
    <>
      {button(`icon-button ${styles.headerToggle}`)}
      {mounted && createPortal(
        <>
          {/* The header is hidden on wide screens, so the same switch floats there. */}
          {button(styles.floatToggle)}
          {shown && <VoiceMode key={`${session.id}:${active.locale}:${voiceLocale}`} onExit={exit} />}
        </>,
        document.body,
      )}
    </>
  );
}
