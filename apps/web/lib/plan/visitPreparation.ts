import { Locale } from "@sva/contracts";
import { z } from "zod";
import { isLocalDate } from "./dates";

export const VisitTask = z.strictObject({
  id: z.uuid(),
  text: z.string().trim().min(1).max(300),
  dueDate: z.string().refine(isLocalDate).nullable(),
  completed: z.boolean(),
  reportDocumentId: z.uuid().optional(),
  source: z.strictObject({
    consultationId: z.uuid(),
    revision: z.number().int().positive(),
    segmentId: z.uuid(),
  }).optional(),
});
export type VisitTask = z.infer<typeof VisitTask>;
export type VisitTaskChange = { kind: "add"; task: VisitTask } | {
  kind: "check";
  id: string;
  completed: boolean;
  expected?: Pick<VisitTask, "text" | "dueDate">;
} | { kind: "remove"; id: string } | {
  kind: "attachReport";
  id: string;
  reportId: string;
  expected: Pick<VisitTask, "text" | "dueDate">;
};
export const VisitTasks = z.array(VisitTask).max(50);

export const CardContact = z.strictObject({
  name: z.string().trim().max(60),
  phone: z.string().trim().max(40),
  relation: z.string().trim().max(30),
  // Opt-in to receive the fixed SOS text (#240). Absent means off, so older records still parse.
  sosMessage: z.boolean().optional(),
});
export type CardContact = z.infer<typeof CardContact>;
// Each "show on card" choice is optional: an absent key means shown, so records saved before the switches still parse.
export const CardShow = z.strictObject({
  age: z.boolean().optional(),
  bloodGroup: z.boolean().optional(),
  allergies: z.boolean().optional(),
  conditions: z.boolean().optional(),
  contacts: z.boolean().optional(),
  preferredHospital: z.boolean().optional(),
  notes: z.boolean().optional(),
  medicines: z.boolean().optional(),
});
export type CardShow = z.infer<typeof CardShow>;
// Fields added in #157 default when absent: a record that fails to parse is skipped, which hides the profile.
const EmergencyCardFields = z.strictObject({
  showName: z.boolean(),
  bloodGroup: z.string().trim().max(20),
  allergies: z.string().trim().max(160),
  conditions: z.string().trim().max(160),
  birthYear: z.number().int().min(1900).refine((year) => year <= new Date().getFullYear(), "birth year is in the future").optional(),
  contacts: z.array(CardContact).max(4).default([]),
  preferredHospital: z.string().trim().max(80).default(""),
  notes: z.string().trim().max(200).default(""),
  cardLocale: Locale.optional(),
  // Android only: send the SOS text to opted-in contacts after the cancel window (#240).
  sosAutoText: z.boolean().optional(),
  show: CardShow.optional(),
  medicationIds: z.array(z.string().min(1)).max(20),
});
// Records saved before #157 kept one contact in contactName/contactPhone; that pair becomes contacts[0].
const readLegacyContact = (input: unknown): unknown => {
  if (typeof input !== "object" || input === null || !("contactName" in input || "contactPhone" in input)) return input;
  const { contactName, contactPhone, ...rest } = input as Record<string, unknown>;
  const name = typeof contactName === "string" ? contactName : "";
  const phone = typeof contactPhone === "string" ? contactPhone : "";
  const legacy = name.trim() || phone.trim() ? [{ name, phone, relation: "" }] : [];
  return { ...rest, contacts: rest.contacts ?? legacy };
};
export const EmergencyCardDetails = z.preprocess(readLegacyContact, EmergencyCardFields);
export type EmergencyCardDetails = z.infer<typeof EmergencyCardDetails>;
const ALL_SHOWN: CardShow = { age: true, bloodGroup: true, allergies: true, conditions: true, contacts: true, preferredHospital: true, notes: true, medicines: true };
export const EMPTY_EMERGENCY_CARD: EmergencyCardDetails = {
  showName: true, bloodGroup: "", allergies: "", conditions: "", contacts: [], preferredHospital: "", notes: "", show: ALL_SHOWN, medicationIds: [],
};
export const EmergencyCardRecord = z.preprocess(readLegacyContact, EmergencyCardFields.extend({ reviewedAt: z.iso.datetime() }));
