import { afterEach, describe, expect, it, vi } from "vitest";
import { armForegroundReminders, onIncomingCall, queueIncomingCall, scheduleTestReminder, setTestReminderScheduler } from "./testReminder";

afterEach(() => setTestReminderScheduler(null));
describe("scheduleTestReminder", () => {
  it("rejects invalid delays and an unavailable scheduler", async () => {
    await expect(scheduleTestReminder(0)).rejects.toThrow("Invalid reminder delay");
    await expect(scheduleTestReminder(Number.NaN)).rejects.toThrow("Invalid reminder delay");
    await expect(scheduleTestReminder(10)).rejects.toThrow("Reminder service unavailable");
  });
  it("uses the mounted profile scheduler and propagates errors", async () => {
    const schedule = vi.fn().mockResolvedValueOnce({ occurrenceId: "dose", at: "later" }).mockRejectedValueOnce(new Error("No eligible medication"));
    setTestReminderScheduler(schedule);
    await expect(scheduleTestReminder(10)).resolves.toEqual({ occurrenceId: "dose", at: "later" });
    expect(schedule).toHaveBeenCalledWith(10);
    await expect(scheduleTestReminder(60)).rejects.toThrow("No eligible medication");
  });
});

it("keeps a native notification tap until the reminder service is ready", () => {
  queueIncomingCall("dose:today");
  const listener = vi.fn();
  const off = onIncomingCall(listener);
  expect(listener).toHaveBeenCalledOnce();
  expect(listener).toHaveBeenCalledWith("dose:today");
  off();
  const next = vi.fn();
  const offNext = onIncomingCall(next);
  expect(next).not.toHaveBeenCalled();
  offNext();
});

it("delivers a foreground reminder at ten seconds and cancels replaced timers", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-13T06:30:00Z"));
    const deliver = vi.fn();
    const entry = { notificationId: 1, occurrenceId: "dose", profileId: "profile", at: "2026-12-13T06:30:10Z" };
    const cancel = armForegroundReminders([entry], deliver);
    vi.advanceTimersByTime(9_999);
    expect(deliver).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(deliver).toHaveBeenCalledExactlyOnceWith(entry);
    const cancelReplacement = armForegroundReminders([{ ...entry, at: "2026-12-13T06:30:20Z" }], deliver);
    cancelReplacement();
    vi.advanceTimersByTime(10_000);
    expect(deliver).toHaveBeenCalledOnce();
    cancel();
  } finally { vi.useRealTimers(); }
});
