import { isNative } from "./runtime";

// Calls cb when the app returns to the foreground. Returns an unsubscribe function.
export function onAppResume(cb: () => void): () => void {
  if (!isNative()) {
    const onVisible = () => {
      if (document.visibilityState === "visible") cb();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }
  let cancelled = false;
  let remove: (() => void) | undefined;
  void import("@capacitor/app").then(async ({ App }) => {
    const handle = await App.addListener("appStateChange", ({ isActive }) => {
      if (isActive) cb();
    });
    if (cancelled) void handle.remove();
    else remove = () => void handle.remove();
  });
  return () => {
    cancelled = true;
    remove?.();
  };
}
