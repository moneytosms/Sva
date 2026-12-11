import type { TFunction } from "@/lib/i18n/t";
import type { CardContact, EmergencyCardDetails } from "@/lib/plan/visitPreparation";

export const SOS_CONTACT_MAX = 3;

export type SosLocationLink = { lat: number; lng: number };

export type SosRecipient = { name: string; phone: string };

const phoneChars = (phone: string): string => phone.replace(/[\s\-().]/g, "");

// Digits for wa.me. A bare 10-digit number is Indian; a leading 0 (trunk prefix) is dropped first.
function waDigits(phone: string): string {
  const d = phone.replace(/\D/g, "").replace(/^0+/, "");
  const full = d.length === 10 ? `91${d}` : d;
  return full.length >= 10 && full.length <= 15 ? full : "";
}

const usable = (phone: string): boolean => waDigits(phone) !== "";

// Fixed text, no health content. The location link is added only when the person chose to share location.
export function sosMessageBody(t: TFunction, location: SosLocationLink | null): string {
  const base = t("sos.msg.body");
  if (!location) return base;
  return `${base} ${t("sos.msg.location", { link: `https://maps.google.com/?q=${location.lat.toFixed(5)},${location.lng.toFixed(5)}` })}`;
}

export function smsHref(phone: string, body: string, platformIsIOS: boolean): string {
  return `sms:${phoneChars(phone)}${platformIsIOS ? "&" : "?"}body=${encodeURIComponent(body)}`;
}

export function whatsAppHref(phone: string, body: string): string {
  return `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(body)}`;
}

export const contactLabel = (c: CardContact): string => c.name || c.relation || c.phone;

// Opted-in contacts with a usable number, capped. Used for rows, status line and auto-SMS alike.
export function sosRecipients(card: Pick<EmergencyCardDetails, "contacts"> | undefined): SosRecipient[] {
  return (card?.contacts ?? [])
    .filter((c) => c.sosMessage === true && usable(c.phone))
    .slice(0, SOS_CONTACT_MAX)
    .map((c) => ({ name: contactLabel(c), phone: c.phone }));
}

export const smsNumber = phoneChars;
