import { expect, it, vi } from "vitest";
import { listAppointments } from "./appointments";
import type { FollowUp } from "@/lib/db/plans";

it("reads follow-ups for the active profile without sending details to the model", async () => {
  const listFollowUps = vi.fn(async (): Promise<FollowUp[]> => []);
  const ctx = { timeZone: "Asia/Kolkata", profileId: "profile", locale: "en" as const, repos: { plans: { listFollowUps } }, guard: async <T>(p: Promise<T>) => p };
  const result = await listAppointments({}, ctx);
  expect(result.forModel).toEqual({ count: 0 });
  expect(listFollowUps).toHaveBeenCalledWith("profile");
});

it("does not write when asked to add an appointment", async () => {
  const { addAppointment } = await import("./appointments");
  const result = await addAppointment({ title: "Visit", when: "2026-12-15" }, { locale: "en" });
  expect(result.forModel.status).toBe("unavailable");
  expect(result).not.toHaveProperty("card");
});
