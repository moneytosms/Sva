export type Channel = "push" | "telegram" | "whatsapp" | "email" | "sms";
export type TemplateId = "generic_update" | "missed_dose" | "sos_alert" | "daily_digest" | "link_joined" | "blood_request";
export type Locale = "en" | "ml" | "hi";
export type ParamValue = string | number | boolean;
export type Params = Record<string, ParamValue>;

export interface OutboxMessage {
  channel: Channel;
  recipientUserId: string;
  subjectId?: string;
  template: TemplateId;
  params: Params;
  priority?: number;
  dedupeKey: string;
  notBefore?: Date;
}

// The outbox row id and its ids-only params travel with the text so a channel can build
// per-row interactions (Telegram inline buttons) without reading the row again.
export interface RenderedMessage {
  id: string;
  template: TemplateId;
  params: Params;
  title: string;
  body: string;
  priority: number;
}

export type SendResult = { ok: true } | { ok: false; retryable: boolean; reason: string };

export const CHANNELS: readonly Channel[] = ["push", "telegram", "whatsapp", "email", "sms"];
export const TEMPLATE_IDS: readonly TemplateId[] = ["generic_update", "missed_dose", "sos_alert", "daily_digest", "link_joined", "blood_request"];
export const LOCALES: readonly Locale[] = ["en", "ml", "hi"];

// Accepts "ml", "ml-IN" or null; anything unknown falls back to English.
export function toLocale(v: string | null | undefined): Locale {
  const p = (v ?? "").slice(0, 2).toLowerCase();
  return (LOCALES as readonly string[]).includes(p) ? (p as Locale) : "en";
}
