import { afterEach, describe, expect, it, vi } from "vitest";
import { scheduleTestReminder, setTestReminderScheduler } from "./testReminder";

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
