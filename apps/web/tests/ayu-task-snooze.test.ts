import { describe, expect, it } from "vitest";
import { detectSnooze } from "../lib/ayu/tasks/snooze";

describe("detectSnooze", () => {
  it("never yields a duration for 'in a bit'", () => {
    expect(detectSnooze("remind me in a bit")).toEqual({ medicine: null, minutes: null });
  });

  it("returns exact minutes for 30 minutes", () => {
    expect(detectSnooze("snooze for 30 minutes")).toEqual({ medicine: null, minutes: 30 });
  });

  it("reads the medicine name and an hour", () => {
    expect(detectSnooze("remind me about my Metformin in an hour")).toEqual({ medicine: "Metformin", minutes: 60 });
  });

  it("returns null minutes for a choice that is not offered", () => {
    expect(detectSnooze("remind me in 20 minutes")).toEqual({ medicine: null, minutes: null });
  });

  it("returns null when there is no reminder cue", () => {
    expect(detectSnooze("what is due today")).toBeNull();
    expect(detectSnooze("later")).toBeNull();
    expect(detectSnooze("in a bit")).toBeNull();
  });

  it("accepts a Hindi cue without a duration", () => {
    expect(detectSnooze("baad mein yaad dilana")).toEqual({ medicine: null, minutes: null });
  });

  it("reads half an hour before the plain hour", () => {
    expect(detectSnooze("half an hour later please remind me")).toEqual({ medicine: null, minutes: 30 });
  });

  it("accepts spelled-out and digit forms", () => {
    expect(detectSnooze("Snooze fifteen minutes")).toEqual({ medicine: null, minutes: 15 });
    expect(detectSnooze("remind me in one hour")).toEqual({ medicine: null, minutes: 60 });
    expect(detectSnooze("remind me in 1 hour")).toEqual({ medicine: null, minutes: 60 });
    expect(detectSnooze("thirty minutes reminder")).toEqual({ medicine: null, minutes: 30 });
  });

  it("accepts Hindi minute and hour forms", () => {
    expect(detectSnooze("15 मिनट बाद याद दिला दो")).toEqual({ medicine: null, minutes: 15 });
    expect(detectSnooze("30 मिनट बाद याद दिला दो")).toEqual({ medicine: null, minutes: 30 });
    expect(detectSnooze("1 घंटे बाद याद दिला दो")).toEqual({ medicine: null, minutes: 60 });
  });

  it("does not match digits inside longer numbers", () => {
    expect(detectSnooze("remind me in 115 minutes")).toEqual({ medicine: null, minutes: null });
    expect(detectSnooze("remind me in 11 hour")).toEqual({ medicine: null, minutes: null });
  });

  it("gives no duration when two different durations are named", () => {
    expect(detectSnooze("remind me in 15 minutes or 30 minutes")).toEqual({ medicine: null, minutes: null });
  });

  it("keeps the medicine casing and stops before the duration", () => {
    expect(detectSnooze("remind me about my BP tablet for 15 minutes")).toEqual({ medicine: "BP tablet", minutes: 15 });
    expect(detectSnooze("Remind me about my Metformin")).toEqual({ medicine: "Metformin", minutes: null });
  });
});
