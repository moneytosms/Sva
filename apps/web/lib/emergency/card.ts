import type { MedicationPlan } from "@/lib/db/plans";
import type { Profile } from "@/lib/db/profiles";
import { fmtQty } from "@/lib/plan/format";
import { localDateIn } from "@/lib/plan/dates";
import type { EmergencyCardDetails } from "@/lib/plan/visitPreparation";
import type { TFunction } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";

// Order here is the order rows appear on the card and in the QR text.
export const EMERGENCY_FIELDS = ["name", "age", "bloodGroup", "allergies", "conditions", "contacts", "preferredHospital", "notes", "medicines"] as const;
export type EmergencyField = (typeof EMERGENCY_FIELDS)[number];

export type CardRow = { field: EmergencyField; label: string; value: string };

export type CardRowsInput = {
  profile: Pick<Profile, "id" | "displayName" | "timezone">;
  medicines: MedicationPlan[] | null;
  now: Date;
  t: TFunction;
};

// The name switch lives on showName; every other field uses the show map, where an absent key means shown.
const fieldVisible = (card: EmergencyCardDetails, field: EmergencyField): boolean =>
  field === "name" ? card.showName : card.show?.[field] !== false;

// Birth year gives a whole-year age in the profile's own calendar, so the age does not shift with the viewer's time zone.
const ageYears = (birthYear: number, now: Date, timeZone: string): number => {
  const currentYear = Number(localDateIn(now, timeZone).slice(0, 4));
  return Math.max(0, currentYear - birthYear);
};

export function cardRows(card: EmergencyCardDetails, input: CardRowsInput): CardRow[] {
  const { profile, medicines, now, t } = input;
  const rows: CardRow[] = [];
  const add = (field: EmergencyField, label: string, value: string) => {
    if (fieldVisible(card, field) && value) rows.push({ field, label, value });
  };

  add("name", t("visit.emergency.name"), profile.displayName);
  if (card.birthYear !== undefined) {
    add("age", t("visit.emergency.field.age"), t("visit.emergency.value.age", { years: ageYears(card.birthYear, now, profile.timezone) }));
  }
  add("bloodGroup", t("visit.emergency.field.bloodGroup"), card.bloodGroup);
  add("allergies", t("visit.emergency.field.allergies"), card.allergies);
  add("conditions", t("visit.emergency.field.conditions"), card.conditions);
  for (const contact of card.contacts) {
    add("contacts", t("visit.emergency.field.contact"), [contact.name, contact.relation, contact.phone].filter(Boolean).join(", "));
  }
  add("preferredHospital", t("visit.emergency.field.hospital"), card.preferredHospital);
  add("notes", t("visit.emergency.field.notes"), card.notes);
  if (medicines) {
    for (const id of card.medicationIds) {
      const med = medicines.find((m) => m.id === id && m.profileId === profile.id);
      if (!med) continue;
      // Medicine names are as typed or verified, so they are never translated.
      add("medicines", t("visit.emergency.medicine"), [med.nameRaw, fmtQty(med.strength)].filter(Boolean).join(" "));
    }
  }
  return rows;
}

export const cardText = (rows: CardRow[]): string => rows.map((row) => `${row.label}: ${row.value}`).join("\n");

const bloodGroupSpeech = {
  "en-IN": { A: "A", B: "B", AB: "AB", O: "O", positive: "positive", negative: "negative" },
  "ml-IN": { A: "ഏ", B: "ബി", AB: "ഏ ബി", O: "ഓ", positive: "പോസിറ്റീവ്", negative: "നെഗറ്റീവ്" },
  "hi-IN": { A: "ए", B: "बी", AB: "ए बी", O: "ओ", positive: "पॉज़िटिव", negative: "नेगेटिव" },
} satisfies Record<LocaleCode, Record<"A" | "B" | "AB" | "O" | "positive" | "negative", string>>;

export function cardRowForSpeech(row: CardRow, locale: LocaleCode): CardRow {
  if (row.field !== "bloodGroup") return row;
  const match = /^(AB|A|B|O)\s*([+−-])$/u.exec(row.value.trim().toUpperCase());
  if (!match) return row;

  const group = match[1] as "A" | "B" | "AB" | "O";
  const words = bloodGroupSpeech[locale];
  const rh = match[2] === "+" ? words.positive : words.negative;
  // The hyphen makes English TTS say the letter A as in “day,” instead of the article.
  const separator = locale === "en-IN" && group === "A" ? "-" : " ";
  return { ...row, value: `${words[group]}${separator}${rh}` };
}

// The QR is for whoever scans it, who may not read the card language, so non-English cards pair each
// line with English. Both row sets come from the same card, so they line up one to one; only labels
// and the age phrase are translated, so a value is doubled only when it differs.
export function qrCardText(rows: CardRow[], englishRows: CardRow[] | null): string {
  if (!englishRows) return cardText(rows);
  return rows
    .map((row, i) => {
      const en = englishRows[i];
      const value = en.value === row.value ? row.value : `${row.value} / ${en.value}`;
      return `${row.label} / ${en.label}: ${value}`;
    })
    .join("\n");
}
