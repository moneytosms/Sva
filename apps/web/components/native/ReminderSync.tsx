"use client";

import { useEffect, useRef } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useT } from "@/lib/i18n/context";
import { onAppResume } from "@/lib/platform/lifecycle";
import { maxReminderEntries, reminderScheduler } from "@/lib/platform/reminders";
import { isNative } from "@/lib/platform/runtime";
import { reminderWindow } from "@/lib/plan/reminderSchedule";

const INTERVAL_MS = 60_000;

// Keeps the native reminder window in step with the active profile's plan (#185). Renders nothing.
// Syncs on mount, profile or language change, after every committed write, return to the foreground and every 60 s while the page
// is visible, so a dose reported in the app leaves the schedule within a minute. Only the active
// profile is ever scheduled; with no profile or no plan an empty window cancels everything.
export function ReminderSync() {
  const { active, plans, doses, status, session: manager } = useProfiles();
  const t = useT();
  const title = t("reminders.notify.title");
  const body = t("reminders.notify.body");
  const takenLabel = t("reminders.notify.taken");
  const snoozeLabel = t("reminders.notify.snooze");
  // JSON of the last window that reached the OS, so an unchanged window costs no native call.
  const last = useRef<string | null>(null);
  // Syncs run one at a time, even across a profile switch, so cancel and schedule never interleave.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    // Until storage has loaded `active` is unknown, and an empty window would wrongly cancel real reminders.
    if (!isNative() || status !== "ready" || !plans || !doses) return;
    const scheduler = reminderScheduler();
    const copy = { title, body, takenLabel, snoozeLabel };
    // Bound to this effect's session, so a queued run from a previous profile is dropped by guard.
    const s = manager.current();
    const once = async () => {
      try {
        const entries = active
          ? await manager.guard(
              s,
              Promise.all([plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id)]).then(([p, reports, reminderPrefs, snoozes]) =>
                reminderWindow({ plans: p, profileId: active.id, reports, reminderPrefs, snoozes, now: new Date(), timeZone: active.timezone, maxEntries: maxReminderEntries() }),
              ),
            )
          : [];
        // Permission state is part of the key: granting notifications or exact alarms later must resync now.
        const perms = await scheduler.permissions().catch(() => null);
        const key = JSON.stringify({ entries, copy, perms });
        if (key === last.current) return;
        await manager.guard(s, scheduler.sync(entries, copy));
        last.current = key;
      } catch {
        // Stale session or a native failure: try again on the next tick, never surface a loop of errors.
      }
    };
    const run = () => {
      queue.current = queue.current.then(once);
    };
    run();
    const timer = window.setInterval(() => document.visibilityState === "visible" && run(), INTERVAL_MS);
    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    const offResume = onAppResume(() => run());
    // Right after a write: the user may close Sva before the next tick.
    const offCommit = manager.onCommit(run);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      offResume();
      offCommit();
    };
  }, [active, plans, doses, status, manager, title, body, takenLabel, snoozeLabel]);

  return null;
}
