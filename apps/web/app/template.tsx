"use client";

import { useEffect, ViewTransition } from "react";

// Link transitionTypes pick the animation; untyped navigations get the default fade.
const byType = {
  "nav-tab": "nav-tab",
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  default: "nav-fade",
} as const;

// Browser and Android back (popstate) update synchronously, so no view transition runs; animate the
// remounted page instead.
let backPending = false;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (backPending = true));

export default function Template({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (!backPending) return;
    backPending = false;
    const main = document.getElementById("main");
    if (!main) return;
    main.classList.remove("route-back");
    void main.offsetWidth; // restart the animation when going back twice in a row
    main.classList.add("route-back");
  }, []);
  return (
    <ViewTransition enter={byType} exit={byType} default="none">
      {children}
    </ViewTransition>
  );
}
