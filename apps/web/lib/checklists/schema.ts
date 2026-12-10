import { z } from "zod";
import { DocumentType } from "@/lib/db/documents";
import { isLocalDate } from "@/lib/plan/dates";

const text = z.string().trim().min(1);
const date = z.string().refine((v) => isLocalDate(v) && v <= new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }));
export const ChecklistSource = z.strictObject({ id: text, title: text, url: z.url().refine((v) => v.startsWith("https://")), accessed: date });
export const ChecklistItem = z.strictObject({ id: text, label: text, detail: text, walletDocType: DocumentType.nullable(), sourceIds: z.array(text).min(1) });
export const Checklist = z.strictObject({ schema: z.literal(1), id: text, version: text, title: text, summary: text, lastVerified: date, caveat: text, sources: z.array(ChecklistSource).min(1), items: z.array(ChecklistItem).min(1) }).superRefine((value, ctx) => {
  const sources = new Set(value.sources.map((s) => s.id));
  const items = new Set(value.items.map((i) => i.id));
  if (sources.size !== value.sources.length || items.size !== value.items.length || value.sources.some((s) => s.accessed > value.lastVerified) || value.items.some((i) => i.sourceIds.some((id) => !sources.has(id)) || /you are eligible|guaranteed|approved/i.test(`${i.label} ${i.detail}`))) {
    ctx.addIssue({ code: "custom", message: "Invalid checklist references, dates, identifiers or claims" });
  }
});
export type Checklist = z.infer<typeof Checklist>;
