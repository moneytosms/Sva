import { z } from "zod";
import { DocumentType } from "@/lib/db/documents";

const documentItem = z.object({ id: z.string(), type: DocumentType, docDate: z.string().nullable(), facility: z.string().nullable() });
export const DocumentsCard = z.object({ kind: z.literal("documents"), items: z.array(documentItem) });
export const DocumentCard = z.object({ kind: z.literal("document"), type: DocumentType, date: z.string().nullable(), facility: z.string().nullable(), notes: z.string().nullable(), lines: z.array(z.string()) });
export const AppointmentsCard = z.object({ kind: z.literal("appointments"), items: z.array(z.object({ localDate: z.string(), localTime: z.string().nullable(), facility: z.string().nullable(), status: z.enum(["reminder", "confirmed_booking"]) })) });
export const RefillsCard = z.object({ kind: z.literal("refills"), items: z.array(z.object({ name: z.string(), known: z.boolean(), remaining: z.number().nullable(), unit: z.string().nullable() })) });
const SummaryItem = z.object({ text: z.string(), details: z.array(z.string()) });
const SummaryGroup = z.object({ heading: z.string(), note: z.string().nullable(), items: z.array(SummaryItem) });
const SummarySection = z.object({ heading: z.string(), intro: z.string(), groups: z.array(SummaryGroup) });
export const VisitCard = z.object({ kind: z.literal("visit"), summary: z.object({ rangeLabel: z.string(), sections: z.array(SummarySection) }), questions: z.array(z.string()) });
export type ExtraCard = z.infer<typeof VisitCard> | z.infer<typeof DocumentsCard> | z.infer<typeof DocumentCard> | z.infer<typeof AppointmentsCard> | z.infer<typeof RefillsCard>;
