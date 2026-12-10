import { isNative } from "./runtime";

// Light tap on the native app; no-op on the web.
export async function tap(): Promise<void> {
  if (!isNative()) return;
  const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
  await Haptics.impact({ style: ImpactStyle.Light });
}
