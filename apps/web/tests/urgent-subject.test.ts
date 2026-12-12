import { describe, expect, it } from "vitest";
import { isSelf, urgentSubject } from "@/lib/emergency/subject";

describe("urgentSubject", () => {
  it.each([
    "my sister fainted",
    "My father has chest pain",
    "someone collapsed and is unconscious",
    "she passed out",
    "meri maa behosh ho gayi",
    "मेरी बहन बेहोश हो गई",
    "അമ്മ ബോധം പോയി",
    "I think my sister fainted",
  ])("is other: %s", (text) => {
    expect(urgentSubject(text)).toBe("other");
  });

  it.each(["I have chest pain", "i can't breathe", "mujhe chest pain hai", "എനിക്ക് നെഞ്ചുവേദന"])("is self: %s", (text) => {
    expect(urgentSubject(text)).toBe("self");
  });

  it.each(["fainted", "chest pain", "unconscious", "the hen", ""])("is unknown: %j", (text) => {
    expect(urgentSubject(text)).toBe("unknown");
  });

  it("treats only self as safe to show the active card", () => {
    expect(isSelf("self")).toBe(true);
    expect(isSelf("other")).toBe(false);
    expect(isSelf("unknown")).toBe(false);
  });
});
