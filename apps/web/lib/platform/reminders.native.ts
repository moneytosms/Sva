import { LocalNotifications } from "@capacitor/local-notifications";
import { z } from "zod";
import type { ReminderEntry } from "@/lib/plan/reminderSchedule";
import type { DoseAction, PermissionState, ReminderCopy, ReminderPermissions, ReminderScheduler, SyncResult } from "./reminders";

const ACTION_TYPE = "DOSE_DUE";

// Untrusted until parsed: the payload comes back from the OS and carries only ids.
const Performed = z.object({
  actionId: z.enum(["taken", "snooze"]),
  notification: z.object({ extra: z.object({ occurrenceId: z.string().min(1), profileId: z.string().min(1) }) }),
});

const NotificationExtra = z.object({ occurrenceId: z.string().min(1), profileId: z.string().min(1) });
const Tap = z.object({ actionId: z.literal("tap"), notification: z.object({ extra: NotificationExtra }) });
const Received = z.object({ extra: NotificationExtra });

const state = (s: string): PermissionState => (s === "granted" ? "granted" : s === "denied" ? "denied" : "prompt");

async function exactAlarm(): Promise<PermissionState> {
  try {
    return state((await LocalNotifications.checkExactNotificationSetting()).exact_alarm);
  } catch {
    // Not Android (or Android below 12 without the setting): there is no separate exact-alarm permission to ask for.
    return "unsupported";
  }
}

async function notifications(): Promise<PermissionState> {
  return state((await LocalNotifications.checkPermissions()).display);
}

export function createNativeScheduler(): ReminderScheduler {
  return {
    async sync(entries: ReminderEntry[], copy: ReminderCopy): Promise<SyncResult> {
      // Cancel the whole previous window first so repeated syncs never leave duplicates.
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map(({ id }) => ({ id })) });
      if (!entries.length) return { mode: "none", scheduled: 0 };

      // Titles are fixed at registration, so register on every sync to follow the profile language.
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: ACTION_TYPE,
            actions: [
              { id: "taken", title: copy.takenLabel, foreground: true },
              { id: "snooze", title: copy.snoozeLabel, foreground: true },
            ],
          },
        ],
      });

      let display = await notifications();
      if (display === "prompt") display = state((await LocalNotifications.requestPermissions()).display);
      if (display !== "granted") return { mode: "none", scheduled: 0, warning: "notifications_denied" };

      // Without the permission the plugin would open system settings on every schedule call; ask for inexact instead.
      const exactState = await exactAlarm();
      const exact = exactState === "granted" || exactState === "unsupported";
      const res = await LocalNotifications.schedule({
        notifications: entries.map((e) => ({
          id: e.notificationId,
          title: copy.title,
          body: copy.body,
          schedule: { at: new Date(e.at), allowWhileIdle: true },
          actionTypeId: ACTION_TYPE,
          smallIcon: "ic_stat_sva",
          extra: { occurrenceId: e.occurrenceId, profileId: e.profileId },
          isExactNotification: exact,
        })),
      });
      const scheduled = res.notifications.length;
      if (!exact) return { mode: "inexact", scheduled, warning: "exact_alarm_denied" };
      if (res.warning) return { mode: "inexact", scheduled, warning: "schedule_warning" };
      return { mode: "exact", scheduled };
    },

    async permissions(): Promise<ReminderPermissions> {
      return { notifications: await notifications(), exactAlarm: await exactAlarm() };
    },

    async requestExactAlarm() {
      await LocalNotifications.changeExactNotificationSetting();
    },

    onAction(cb: (a: DoseAction) => void) {
      let cancelled = false;
      let remove: (() => void) | undefined;
      let removeReceived: (() => void) | undefined;
      void LocalNotifications.addListener("localNotificationReceived", (notification) => {
        const extra = Received.safeParse(notification);
        if (extra.success && typeof window !== "undefined" && document.visibilityState === "visible") window.location.assign(`/call/?occ=${encodeURIComponent(extra.data.extra.occurrenceId)}`);
      }).then((h) => {
        if (cancelled) void h.remove();
        else removeReceived = () => void h.remove();
      });
      void LocalNotifications.addListener("localNotificationActionPerformed", (performed) => {
        const tap = Tap.safeParse(performed);
        if (tap.success) {
          if (typeof window !== "undefined") window.location.assign(`/call/?occ=${encodeURIComponent(tap.data.notification.extra.occurrenceId)}`);
          return;
        }
        const p = Performed.safeParse(performed);
        if (!p.success) return;
        cb({ action: p.data.actionId, ...p.data.notification.extra });
      }).then((h) => {
        if (cancelled) void h.remove();
        else remove = () => void h.remove();
      });
      return () => {
        cancelled = true;
        remove?.();
        removeReceived?.();
      };
    },
  };
}
