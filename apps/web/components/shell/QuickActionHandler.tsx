"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { onQuickAction, quickActionHref } from "@/lib/platform/quickActions";
import { useProfiles } from "../ProfileProvider";

export function QuickActionHandler({ onTalk }: { onTalk: () => void }) {
  const router = useRouter();
  const { active } = useProfiles();

  useEffect(() => onQuickAction((action) => router.push(quickActionHref(action))), [router]);

  useEffect(() => {
    const checkTalk = () => {
      if (window.location.hash !== "#talk" || !active) return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      onTalk();
    };
    checkTalk();
    window.addEventListener("hashchange", checkTalk);
    return () => window.removeEventListener("hashchange", checkTalk);
  }, [active, onTalk]);

  return null;
}
