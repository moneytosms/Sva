import { createT, type TFunction } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import { cleanExtra, type ScriptLine } from "./script";

export type BystanderFacts = {
  happened?: string;
  place?: string;
  age?: string;
  relation?: string;
  confirmed: ReadonlyArray<"happened" | "place" | "age" | "relation">;
};

const BYSTANDER_ORDER = [
  ["relation", "sos.script.relation"],
  ["age", "sos.script.bystanderAge"],
  ["place", "sos.script.place"],
  ["happened", "sos.script.happened"],
] as const;

// Read-aloud script for a bystander calling on behalf of someone else: only caller-confirmed facts, never card data.
export function buildBystanderScript(
  locale: LocaleCode,
  facts: BystanderFacts,
  t: TFunction = createT(locale),
): { lines: ScriptLine[]; text: string } {
  const confirmed = new Set(facts.confirmed);
  const lines: ScriptLine[] = [];

  for (const [field, msgKey] of BYSTANDER_ORDER) {
    if (!confirmed.has(field)) continue;
    const value = cleanExtra(facts[field]);
    if (!value) continue;
    lines.push({ key: field, text: t(msgKey, { value }) });
  }

  return { lines, text: lines.map((l) => l.text).join(" ") };
}
