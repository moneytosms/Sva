import { z } from "zod";
import { createT } from "@/lib/i18n/t";
import type { LocaleCode } from "@/lib/i18n/types";
import type { MessageKey } from "@/lib/i18n/messages";

export const HELPLINE_1930 = "1930";
export const CYBERCRIME_PORTAL_URL = "https://cybercrime.gov.in";

export const REPORT_FIELDS = {
  amount: { label: "civic.field.amount", max: 18 },
  occurredAt: { label: "civic.field.occurredAt", max: 80 },
  transactionId: { label: "civic.field.transactionId", max: 80 },
  bank: { label: "civic.field.bank", max: 80 },
  accountHint: { label: "civic.field.accountHint", max: 4 },
  callerDetails: { label: "civic.field.callerDetails", max: 120 },
  notes: { label: "civic.field.notes", max: 240 },
} as const satisfies Record<string, { label: MessageKey; max: number }>;
export type ReportField = keyof typeof REPORT_FIELDS;
export const REPORT_FIELD_NAMES = Object.keys(REPORT_FIELDS) as ReportField[];

const field = (key: ReportField) => z.string().trim().max(REPORT_FIELDS[key].max);
// Keep phone numbers and transaction references usable without accepting obvious credentials in free text.
const secret = /(?:\b(?:otp|(?:upi )?pin|cvv|password|account(?: number)?|card(?: number)?)\b\s*(?::|=)?\s*\p{Nd}{4,}|\bpassword\s*[:=]\s*\S+)/iu;
const longNumber = /(?:\p{Nd}[ -]?){13,}/u;
const details = (key: ReportField) => field(key).refine((value) => !secret.test(value) && !longNumber.test(value));
export const reportFields = {
  amount: field("amount").regex(/^$|^\p{Nd}+(?:[.,]\p{Nd}+)*$/u).optional(),
  occurredAt: field("occurredAt").optional(),
  transactionId: field("transactionId").refine((value) => !secret.test(value)).optional(),
  bank: details("bank").optional(),
  accountHint: field("accountHint").regex(/^$|^\p{Nd}{4}$/u).optional(),
  callerDetails: details("callerDetails").optional(),
  notes: details("notes").optional(),
};

export const hasReportDetails = (data: Partial<Record<ReportField, string | undefined>>) => REPORT_FIELD_NAMES.some((key) => Boolean(data[key]));
export const Report1930Input = z.strictObject(reportFields).refine(hasReportDetails);
export type Report1930Input = z.infer<typeof Report1930Input>;

export function reportReadoutText(card: Report1930Input, locale: LocaleCode): string {
  const t = createT(locale);
  return REPORT_FIELD_NAMES.flatMap((key) => {
    const value = card[key]?.trim();
    return value ? [t("civic.report.readoutField", { field: t(REPORT_FIELDS[key].label), value })] : [];
  }).join(" ");
}
