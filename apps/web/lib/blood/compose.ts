import type { BloodComponent, BloodGroup, DistrictCode } from "@/lib/blood/constants";
import { BLOOD_POINTERS } from "@/lib/blood/pointers";
import { LIVE, type RuntimeCatalog } from "@/lib/i18n/locales";
import type { MessageKey } from "@/lib/i18n/messages";
import { createT, formatDate } from "@/lib/i18n/t";
import type { LocaleCode, ShortLocale } from "@/lib/i18n/types";

export type ComposeInput = {
  group: BloodGroup;
  component: BloodComponent;
  units: number;
  hospital: string;
  district: DistrictCode;
  neededByDate: string; // YYYY-MM-DD
  neededByTime: string | null; // HH:MM
  contactName: string | null;
  contactPhone: string | null;
};

const FULL: Record<ShortLocale, LocaleCode> = { en: "en-IN", ml: "ml-IN", hi: "hi-IN" };

// Date-only values are formatted in UTC so the calendar day never shifts; a time makes it an Asia/Kolkata instant.
function when(input: ComposeInput, locale: ShortLocale): string {
  const full = FULL[locale];
  if (!input.neededByTime) return formatDate(input.neededByDate, full, "UTC", { dateStyle: "long" });
  return formatDate(`${input.neededByDate}T${input.neededByTime}:00+05:30`, full, "Asia/Kolkata", { dateStyle: "long", timeStyle: "short" });
}

// The hospital, group and contact are inserted exactly as given: never translated or transliterated.
export function composeBloodRequest(input: ComposeInput, locale: ShortLocale, catalog: RuntimeCatalog<MessageKey> = LIVE): { text: string } {
  const t = createT(locale, catalog);
  const contact = [input.contactName?.trim(), input.contactPhone?.trim()].filter(Boolean).join(", ");
  const lines = [
    t("bloodCompose.msg.need", { group: input.group, component: t(`bloodCompose.component.${input.component}`), units: input.units }),
    t("bloodCompose.msg.where", { hospital: input.hospital.trim(), district: t(`bloodCompose.district.${input.district}`) }),
    t("bloodCompose.msg.when", { when: when(input, locale) }),
    contact ? t("bloodCompose.msg.contact", { contact }) : t("bloodCompose.msg.noContact"),
    t("bloodCompose.msg.neverPay"),
    t("bloodCompose.msg.centreDecides"),
    t("bloodCompose.msg.pointers"),
  ];
  return { text: lines.join("\n") };
}

// WhatsApp: wa.me share link (ADR 0010).
// Telegram: https://core.telegram.org/widgets/share (read 2026-12-11) says to open
//   https://t.me/share/url?url={url}&text={text}, both URL-encoded. `url` is the link being shared, so we pass the
//   Pol-Blood page the message already names; `text` is the composed message.
// SMS: `sms:?body=` is the portable form (iOS and Android both open a draft with no recipient). Not verified on a
//   device here; Android may need `sms:?body=` while some older iOS versions expect `sms:&body=`.
export function shareLinks(text: string): { whatsapp: string; telegram: string; sms: string } {
  const body = encodeURIComponent(text);
  const polBlood = BLOOD_POINTERS.find((p) => p.id === "pol-blood")!.url;
  return {
    whatsapp: `https://wa.me/?text=${body}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(polBlood)}&text=${body}`,
    sms: `sms:?body=${body}`,
  };
}

// The required fields, in the order the form shows them.
export const REQUIRED_FIELDS = ["group", "component", "hospital", "district", "date"] as const;
export type RequiredField = (typeof REQUIRED_FIELDS)[number];

export function missingFields(input: { group: string; component: string; hospital: string; district: string; date: string }): RequiredField[] {
  return REQUIRED_FIELDS.filter((f) => (f === "hospital" ? !input.hospital.trim() : !input[f]));
}

// The device's own calendar day as YYYY-MM-DD, which is what a date input compares against.
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// YYYY-MM-DD strings compare correctly as text. A request that is already out of date is never shared.
export function isPastDate(date: string, today: string): boolean {
  return date !== "" && date < today;
}
