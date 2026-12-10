import { Capacitor } from "@capacitor/core";

// Capacitor core is small and sync; plugin packages are imported dynamically by their callers.
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

export function platformName(): "web" | "android" | "ios" {
  const name = Capacitor.getPlatform();
  return name === "android" || name === "ios" ? name : "web";
}
