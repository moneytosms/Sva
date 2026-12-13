import { describe, expect, it } from "vitest";
import { readingFastPath } from "./fastpath";

describe("readingFastPath", () => {
  it.each([
    "I want to record my BP 130 over 85",
    "मेरी बीपी दर्ज करें 130 ऊपर 85",
    "എന്റെ ബിപി രേഖപ്പെടുത്തുക 130 മുകളിൽ 85",
  ])("proposes the spoken BP for %s", (phrase) => {
    expect(readingFastPath(phrase)).toEqual({ name: "record_reading", args: { kind: "bp", value: "130/85" } });
  });

  it.each(["what is my BP 130 over 85", "record my BP 130 over 85 and 90", "record my BP 130"])(
    "does not guess from %s", (phrase) => expect(readingFastPath(phrase)).toBeNull(),
  );
});

it("keeps symptom words from the original utterance", async () => {
  const { extraFastPath } = await import("./fastpath");
  expect(extraFastPath("log symptom headache after lunch", "en", "Log symptom Headache, after lunch!")).toEqual({
    name: "log_symptom", args: { text: "Headache, after lunch!" },
  });
});

it("dispatches exact document, note and appointment phrases", async () => {
  const { extraFastPath } = await import("./fastpath");
  expect(extraFastPath("read document doc 1", "en", "read document doc-1")).toMatchObject({ name: "read_document", args: { documentId: "doc-1" } });
  expect(extraFastPath("add note hello", "en", "add note Hello.")).toMatchObject({ name: "add_note", args: { text: "Hello." } });
  expect(extraFastPath("add appointment clinic 2026 12 15", "en", "add appointment Clinic 2026-12-15")).toMatchObject({ name: "add_appointment", args: { title: "Clinic", when: "2026-12-15" } });
});
