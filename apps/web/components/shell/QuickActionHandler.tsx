"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onQuickAction, quickActionHref, type QuickAction } from "@/lib/platform/quickActions";
import { useProfiles } from "../ProfileProvider";

function notifyHashAction() {
  window.dispatchEvent(new Event("hashchange"));
}

function routePath(path: string) {
  return path === "/" ? path : path.replace(/\/+$/, "");
}

export function QuickActionHandler({ onTalk }: { onTalk: () => void }) {
  const router = useRouter();
  const pathname = routePath(usePathname() ?? "/");
  const { active } = useProfiles();
  const pathnameRef = useRef(pathname);
  const pendingAction = useRef<QuickAction | null>(null);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  useEffect(() => onQuickAction((action) => {
    const targetPath = action === "record" ? "/consultation" : "/";
    if (action !== "record" && pathnameRef.current === targetPath) {
      window.location.hash = `#${action}`;
      return;
    }
    pendingAction.current = action;
    router.push(quickActionHref(action));
    if (pathnameRef.current === targetPath) {
      pendingAction.current = null;
    }
  }), [router]);

  useEffect(() => {
    const action = pendingAction.current;
    if (!action) return;
    const targetPath = action === "record" ? "/consultation" : "/";
    if (pathname !== targetPath) return;
    if (action !== "record" && (routePath(window.location.pathname) !== targetPath || window.location.hash !== `#${action}`)) return;
    pendingAction.current = null;
    if (action !== "record") notifyHashAction();
  }, [pathname]);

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
