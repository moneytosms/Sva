import type { CardRow, EmergencyField } from "@/lib/emergency/card";
import { createT, type TFunction } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";

export const EXTRA_MAX = 120;

// Typed or dictated, single line, capped; never inferred.
export const cleanExtra = (s: string | undefined): string => (s ?? "").replace(/\s+/g, " ").trim().slice(0, EXTRA_MAX);

export type ScriptLine = { key: string; text: string };

// The read-aloud script for a bystander. Built only from rows visible on the card plus the two typed lines;
// a missing row is skipped, never padded with "not given". `t` is for tests that pass the full catalog.
export function buildScript(
  rows: CardRow[],
  locale: LocaleCode,
  extra: { happened?: string; place?: string },
  t: TFunction = createT(locale),
): { lines: ScriptLine[]; text: string } {
  const values = (field: EmergencyField) => rows.filter((r) => r.field === field).map((r) => r.value);
  const joined = (field: EmergencyField) => values(field).join("; ");
  const lines: ScriptLine[] = [];
  const add = (key: string, text: string | null) => {
    if (text) lines.push({ key, text });
  };

  const name = joined("name");
  const age = joined("age");
  add("who", name && age ? t("sos.script.whoAge", { name, age }) : name ? t("sos.script.who", { name }) : age ? t("sos.script.age", { age }) : null);
  const place = cleanExtra(extra.place);
  add("place", place ? t("sos.script.place", { value: place }) : null);
  const list = (key: "bloodGroup" | "conditions" | "medicines" | "allergies" | "contacts") => {
    const value = joined(key);
    add(key, value ? t(`sos.script.${key}`, { value }) : null);
  };
  list("bloodGroup");
  list("conditions");
  list("medicines");
  list("allergies");
  list("contacts");
  const happened = cleanExtra(extra.happened);
  add("happened", happened ? t("sos.script.happened", { value: happened }) : null);

  return { lines, text: lines.map((l) => l.text).join(" ") };
}
