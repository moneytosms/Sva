import { ViewTransition } from "react";

// Link transitionTypes pick the animation; untyped navigations (browser or Android back) get the default fade.
const byType = {
  "nav-tab": "nav-tab",
  "nav-forward": "nav-forward",
  "nav-back": "nav-back",
  default: "nav-fade",
} as const;

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter={byType} exit={byType} default="none">
      {children}
    </ViewTransition>
  );
}
