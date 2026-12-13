import { z } from "zod";
import type { LocaleCode } from "@/lib/i18n/types";

const text = z.string().refine(value => value.trim().length > 0);
const review = z.strictObject({ role: text, date: z.iso.date(), approved: z.boolean() }).nullable();

export const FirstAidSequence = z.strictObject({
  id: text,
  scenario: z.literal("fainting"),
  version: z.number().int().min(1),
  locale: z.enum(["en-IN", "ml-IN", "hi-IN"]),
  steps: z.array(text).min(1).max(8),
  sources: z.array(z.strictObject({ title: text, url: z.url({ protocol: /^https$/ }), licence: text })).min(1),
  review: z.strictObject({ clinical: review, fluent: review }),
});

export type FirstAidSequence = z.infer<typeof FirstAidSequence>;

export function approvedSequence(all: unknown[], scenario: "fainting", locale: LocaleCode): FirstAidSequence | null {
  let selected: FirstAidSequence | null = null;
  for (const record of all) {
    const parsed = FirstAidSequence.safeParse(record);
    if (!parsed.success) continue;
    const entry = parsed.data;
    if (entry.scenario !== scenario || entry.locale !== locale || entry.review.clinical?.approved !== true) continue;
    if (locale !== "en-IN" && entry.review.fluent?.approved !== true) continue;
    if (!selected || entry.version > selected.version) selected = entry;
  }
  return selected;
}
