import { isNative } from "./runtime";

export type QuickAction = "talk" | "record" | "sos";

const QUICK_ACTION_URL = /^in\.sva\.app:\/\/open\/(talk|record|sos)\/?$/;

export function parseQuickActionUrl(url: string): QuickAction | null {
  const match = QUICK_ACTION_URL.exec(url);
  return match?.[1] === "talk" || match?.[1] === "record" || match?.[1] === "sos" ? match[1] : null;
}

export function quickActionHref(action: QuickAction): "/#talk" | "/consultation/" | "/#sos" {
  if (action === "talk") return "/#talk";
  if (action === "record") return "/consultation/";
  return "/#sos";
}

export function onQuickAction(cb: (action: QuickAction) => void): () => void {
  if (!isNative()) return () => undefined;

  let cancelled = false;
  let remove: (() => void) | undefined;
  void import("@capacitor/app").then(async ({ App }) => {
    const listener = await App.addListener("appUrlOpen", ({ url }) => {
      const action = parseQuickActionUrl(url);
      if (action) cb(action);
    });
    if (cancelled) {
      void listener.remove();
      return;
    }
    remove = () => void listener.remove();
    const launch = await App.getLaunchUrl();
    if (cancelled || !launch?.url) return;
    const action = parseQuickActionUrl(launch.url);
    if (action) cb(action);
  });
  return () => {
    cancelled = true;
    remove?.();
  };
}
