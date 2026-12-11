"use client";

import { useEffect } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { useAccount } from "@/lib/account/useAccount";
import { inboxRelayDeps, pullInboxRelay } from "@/lib/sharing/inboxRelay";

export function RelayPull() {
  const { inbox, active, session: manager } = useProfiles();
  const session = useSession();
  const { user, status } = useAccount();
  const accountId = user?.id;
  const locale = active?.locale ?? "en-IN";

  useEffect(() => {
    if (status !== "signed_in" || !accountId || !inbox || !session.profileId) return;
    const cancel = new AbortController();
    const deps = inboxRelayDeps(inbox, locale, cancel.signal);
    let pulling = false;
    const pull = () => {
      if (pulling || cancel.signal.aborted || document.visibilityState !== "visible") return;
      pulling = true;
      void pullInboxRelay(manager, session, deps).catch(() => {}).finally(() => { pulling = false; });
    };
    document.addEventListener("visibilitychange", pull);
    pull();
    return () => {
      cancel.abort();
      document.removeEventListener("visibilitychange", pull);
    };
  }, [status, accountId, inbox, locale, manager, session]);

  return null;
}
