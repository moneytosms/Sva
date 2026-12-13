"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { registerTool } from "@/lib/agent";
import { useProfiles } from "@/components/ProfileProvider";
import { useT } from "@/lib/i18n/context";
import { createT, formatTime } from "@/lib/i18n/t";
import { onAppResume } from "@/lib/platform/lifecycle";
import { maxReminderEntries, reminderScheduler } from "@/lib/platform/reminders";
import { isNative } from "@/lib/platform/runtime";
import { notificationIdFor, reminderWindow, type ReminderEntry } from "@/lib/plan/reminderSchedule";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import { fmtMeal, fmtQty } from "@/lib/plan/format";
import { cacheReminderAudio, onIncomingCall, setTestReminderScheduler } from "@/lib/plan/testReminder";

const INTERVAL_MS = 60_000;

// Keeps the native reminder window in step with the active profile's plan (#185). Renders nothing.
// Syncs on mount, profile or language change, after every committed write, return to the foreground and every 60 s while the page
// is visible, so a dose reported in the app leaves the schedule within a minute. Only the active
// profile is ever scheduled; with no profile or no plan an empty window cancels everything.
export function ReminderSync() {
  const { active, plans, doses, status, session: manager } = useProfiles();
  const t = useT();
  const router = useRouter();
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
    if (status !== "ready" || !plans || !doses) return;
    const scheduler = reminderScheduler();
    const copy = { title, body, takenLabel, snoozeLabel };
    // Bound to this effect's session, so a queued run from a previous profile is dropped by guard.
    const s = manager.current();
    let testEntry: ReminderEntry | null = null;
    let timers: number[] = [];
    let live = true;
    const scheduleTest = async (seconds: number) => {
      if (!active) throw new Error("No active profile");
      const [p, reports, prefs, snoozes] = await manager.guard(s, Promise.all([plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id)]));
      const occurrence = todaysOccurrences(p, reports, prefs, new Date(), active.timezone, snoozes).find((o) => o.state !== "taken" && o.state !== "skipped");
      const plan = occurrence && p.find((item) => item.id === occurrence.planId);
      if (!occurrence || !plan) throw new Error("No eligible medication");
      const at = new Date(Date.now() + seconds * 1000).toISOString();
      testEntry = { occurrenceId: occurrence.id, profileId: active.id, notificationId: notificationIdFor(`test:${occurrence.id}`, new Set()), at };
      const medicine = [plan.nameRaw, fmtQty(plan.strength), fmtMeal(plan.mealTiming, t)].filter(Boolean).join(", ");
      void cacheReminderAudio(occurrence.id, t("call.line", { medicine, time: formatTime(at, active.locale, active.timezone) }), "en-IN", s.signal);
      const scheduled = queue.current.then(once);
      queue.current = scheduled.catch(() => undefined);
      await scheduled;
      return { occurrenceId: occurrence.id, at };
    };
    setTestReminderScheduler(scheduleTest);
    registerTool("schedule_test_reminder", async (args, ctx) => {
      const seconds = args.inSeconds;
      if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 1 || seconds > 86400) throw new Error("Invalid reminder delay");
      if (ctx.profileId !== s.profileId || !manager.isCurrent(s)) throw new Error("Reminder session ended");
      const say = createT(ctx.locale);
      const confirmed = await ctx.confirm({ kind: "confirm", title: say("call.confirmTitle"), readback: say("call.confirmReadback", { seconds }), fields: [{ label: say("call.confirmDelay"), value: say("call.confirmDelayValue", { seconds }) }] });
      if (!confirmed) return { forModel: { scheduled: false }, say: say("agent.notSaved") };
      if (!manager.isCurrent(s)) throw new Error("Reminder session ended");
      await ctx.commit(async (profileId) => {
        if (profileId !== s.profileId) throw new Error("Reminder session ended");
        await scheduleTest(seconds);
      });
      return { forModel: { scheduled: true }, say: say("call.scheduled") };
    }, { write: true });
    const once = async () => {
      const result = active
        ? await manager.guard(s, Promise.all([plans.listActive(active.id), doses.reports(active.id), doses.reminderPrefs(active.id), doses.snoozes(active.id)]).then(([p, reports, reminderPrefs, snoozes]) => ({
            plans: p,
            entries: reminderWindow({ plans: p, profileId: active.id, reports, reminderPrefs, snoozes, now: new Date(), timeZone: active.timezone, maxEntries: maxReminderEntries() }),
          })))
        : { plans: [], entries: [] };
      if (!live || !manager.isCurrent(s)) throw new Error("Reminder session ended");
      const all = testEntry && Date.parse(testEntry.at) > Date.now() ? [...result.entries, testEntry] : result.entries;
      const next = result.entries[0];
      const plan = next && result.plans.find((p) => next.occurrenceId.startsWith(`${p.id}:`));
      if (next && plan && active && next.occurrenceId !== testEntry?.occurrenceId) {
        const medicine = [plan.nameRaw, fmtQty(plan.strength), fmtMeal(plan.mealTiming, t)].filter(Boolean).join(", ");
        void cacheReminderAudio(next.occurrenceId, t("call.line", { medicine, time: formatTime(next.at, active.locale, active.timezone) }), "en-IN", s.signal);
      }
      if (!isNative()) {
        for (const timer of timers) window.clearTimeout(timer);
        timers = all.map((entry) => window.setTimeout(() => {
          if (live && manager.isCurrent(s) && document.visibilityState === "visible") router.push(`/call?occ=${encodeURIComponent(entry.occurrenceId)}`);
        }, Math.max(0, Date.parse(entry.at) - Date.now())));
        return;
      }
      const perms = await scheduler.permissions().catch(() => null);
      const key = JSON.stringify({ entries: all, copy, perms });
      if (key === last.current) return;
      const synced = await manager.guard(s, scheduler.sync(all, copy));
      if (all.length && (synced.mode === "none" || synced.scheduled < all.length)) throw new Error("Notifications unavailable");
      last.current = key;
    };
    const run = () => {
      queue.current = queue.current.then(once).catch(() => undefined);
    };
    run();
    const timer = window.setInterval(() => document.visibilityState === "visible" && run(), INTERVAL_MS);
    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    const offResume = onAppResume(() => run());
    const offCall = onIncomingCall((id) => router.push(`/call?occ=${encodeURIComponent(id)}`));
    // Right after a write: the user may close Sva before the next tick.
    const offCommit = manager.onCommit(run);
    return () => {
      live = false;
      setTestReminderScheduler(null);
      for (const pending of timers) window.clearTimeout(pending);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      offResume();
      offCall();
      offCommit();
    };
  }, [active, plans, doses, status, manager, title, body, takenLabel, snoozeLabel, t, router]);

  return null;
}
