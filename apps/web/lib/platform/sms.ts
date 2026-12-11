import { registerPlugin } from "@capacitor/core";
import { platformName } from "./runtime";

// In-repo Android plugin (SosSmsPlugin.java). Phone numbers and text are never logged here.
type Permission = { granted: boolean };
interface SosSmsPlugin {
  checkPermission(): Promise<Permission>;
  requestPermission(): Promise<Permission>;
  send(options: { to: string[]; body: string }): Promise<{ sent: number }>;
}

const plugin = registerPlugin<SosSmsPlugin>("SosSms");

// Silent SMS exists only in the Android app; iPhone and the web use sms: links.
export const smsBridgeAvailable = (): boolean => platformName() === "android";

export async function smsPermissionGranted(): Promise<boolean> {
  if (!smsBridgeAvailable()) return false;
  try {
    return (await plugin.checkPermission()).granted;
  } catch {
    return false;
  }
}

export async function requestSmsPermission(): Promise<boolean> {
  if (!smsBridgeAvailable()) return false;
  try {
    return (await plugin.requestPermission()).granted;
  } catch {
    return false;
  }
}

// Resolves true when the platform accepted every message; false on any failure or off Android.
export async function sendSms(to: string[], body: string): Promise<boolean> {
  if (!smsBridgeAvailable() || to.length === 0) return false;
  try {
    return (await plugin.send({ to, body })).sent === to.length;
  } catch {
    return false;
  }
}
