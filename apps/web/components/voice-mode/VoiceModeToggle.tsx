"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useProfiles, useSession } from "../ProfileProvider";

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
// The shell's "Talk to Ayu" buttons call this; VoiceModeHost draws the overlay.
export function openVoiceMode(): void {
  window.history.pushState({ svaVoice: true }, "", addressFor(true));
  changed();
}

export function VoiceModeHost() {
  const { active, voiceLocale } = useProfiles();
  const session = useSession();
  const router = useRouter();
  const open = useSyncExternalStore(subscribe, inUrl, () => false);
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const shown = open && !!active;

  // Stays mounted for the length of the leaving animation.
  const [rendered, setRendered] = useState(false);
  if (shown && !rendered) setRendered(true);
  useEffect(() => {
    if (shown || !rendered) return;
    const id = window.setTimeout(() => setRendered(false), 220);
    return () => window.clearTimeout(id);
  }, [shown, rendered]);

  // A deep link has no app entry underneath; add one so Back stays inside the app.
  useEffect(() => {
    if (!shown || marked()) return;
    window.history.replaceState(window.history.state, "", addressFor(false));
    openVoiceMode();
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

  return mounted && active && (shown || rendered)
    ? createPortal(<VoiceMode key={`${session.id}:${active.locale}:${voiceLocale}`} onExit={exit} closing={!shown} />, document.body)
    : null;
}
