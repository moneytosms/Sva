import type { ReminderEntry } from "@/lib/plan/reminderSchedule";
import { isNative, platformName } from "./runtime";

// Text shown by the system. It is generic on purpose: no medicine, profile, strength or time.
export type ReminderCopy = { title: string; body: string; takenLabel: string; snoozeLabel: string };

export type PermissionState = "granted" | "denied" | "prompt" | "unsupported";
export type ReminderPermissions = { notifications: PermissionState; exactAlarm: PermissionState };

// "inexact" means the system may deliver up to about an hour late.
export type SyncResult = {
  mode: "none" | "exact" | "inexact";
  scheduled: number;
  warning?: "notifications_denied" | "exact_alarm_denied" | "schedule_warning";
};

export type DoseAction = { occurrenceId: string; profileId: string; action: "taken" | "snooze" };

export interface ReminderScheduler {
  // Replaces every pending Sva reminder with `entries`.
  sync(entries: ReminderEntry[], copy: ReminderCopy): Promise<SyncResult>;
  permissions(): Promise<ReminderPermissions>;
  requestExactAlarm(): Promise<void>;
  onAction(cb: (a: DoseAction) => void): () => void;
}

// iOS keeps at most 64 pending notifications.
export const maxReminderEntries = () => (platformName() === "ios" ? 60 : 400);

const none: ReminderScheduler = {
  sync: async () => ({ mode: "none", scheduled: 0 }),
  permissions: async () => ({ notifications: "unsupported", exactAlarm: "unsupported" }),
  requestExactAlarm: async () => undefined,
  onAction: () => () => undefined,
};

let native: Promise<ReminderScheduler> | null = null;
const loadNative = () =>
  (native ??= import("./reminders.native")
    .then((m) => m.createNativeScheduler())
    .catch((e: unknown) => {
      // Do not cache a failed load; the next call retries.
      native = null;
      throw e;
    }));

// The Capacitor plugin is imported only on the native build, so the web bundle never loads it.
const lazyNative: ReminderScheduler = {
  sync: async (e, c) => (await loadNative()).sync(e, c),
  permissions: async () => (await loadNative()).permissions(),
  requestExactAlarm: async () => (await loadNative()).requestExactAlarm(),
  onAction(cb) {
    let cancelled = false;
    let off: (() => void) | undefined;
    void loadNative()
      .then((s) => {
        if (!cancelled) off = s.onAction(cb);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      off?.();
    };
  },
};

export const reminderScheduler = (): ReminderScheduler => (isNative() ? lazyNative : none);
