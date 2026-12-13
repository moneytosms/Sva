import { expect, it } from "vitest";
import { FIRST_AID } from "@/content/first-aid";
import { approvedSequence } from "@/lib/emergency/firstAid";

// Synthetic schema fixtures only. Neither the review nor the content is real.
const review = { role: "TEST_ONLY", date: "2000-01-01", approved: true };
const sample = {
  id: "fixture", scenario: "fainting", version: 1, locale: "en-IN", steps: ["[fixture]"],
  sources: [{ title: "fixture", url: "https://example.invalid", licence: "fixture" }],
  review: { clinical: review, fluent: null },
};
const select = (entries: unknown[]) => approvedSequence(entries, "fainting", "en-IN");

it("ships no authored steps pending human review", () => {
  expect(FIRST_AID).toEqual([]);
  expect(select(FIRST_AID)).toBeNull();
});
it("does not bypass clinical approval", () => {
  for (const clinical of [null, { ...review, approved: false }, { ...review, role: " " }, { ...review, date: "bad" }])
    expect(select([{ ...sample, review: { clinical, fluent: review } }])).toBeNull();
});
it("requires fluent approval for the exact translated locale without falling back", () => {
  for (const locale of ["ml-IN", "hi-IN"] as const) {
    const translated = { ...sample, locale };
    const get = (fluent: unknown) => approvedSequence([sample, { ...translated, review: { clinical: review, fluent } }], "fainting", locale);
    expect(get(null)).toBeNull();
    expect(get({ ...review, approved: false })).toBeNull();
    expect(get(review)?.locale).toBe(locale);
  }
});
it("selects only the highest valid reviewed version", () => {
  expect(select([sample])).toEqual(sample);
  const invalid = [null, {}, { ...sample, extra: true }, { ...sample, scenario:"other" }, { ...sample, steps: [" "] },
    { ...sample, steps: Array(9).fill("fixture") }, { ...sample, sources: [] },
    { ...sample, sources:[{...sample.sources[0], url:"javascript:void(0)"}] }];
  expect(select(invalid)).toBeNull();
  expect(select([{ ...sample, version: 2 }, sample, { ...sample, version: 3, review: null }, ...invalid])?.version).toBe(2);
});
