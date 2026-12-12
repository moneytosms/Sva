import type { Suggestion } from "@/lib/consultation/extract";
import { MED_FIELDS, type MedField } from "@/lib/plan/medication";

export type Side = "visit" | "document";

export type FieldOutcome = "agree" | "differ" | "only_visit" | "only_document" | "unclear";

export type FieldComparison = {
  field: MedField;
  visit: string | null;
  document: string | null;
  outcome: FieldOutcome;
};

export type MedicineComparison = {
  key: string;
  visitId: string | null;
  documentId: string | null;
  fields: FieldComparison[];
  outcome: "agree" | "conflict" | "only_visit" | "only_document";
};

export type Resolution = {
  key: string;
  field: MedField;
  chosen: Side;
  value: string;
  visitRevision: number;
  documentVersion: string;
};

/** Normalize a medicine name for strict pairing without transliteration or fuzzy matching. */
export function medicineKey(name: string): string {
  return name.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
}

function isAmbiguous(s: Suggestion, field: MedField): boolean {
  return s.ambiguous.some((entry) => entry.field === field);
}

function formatQuantity(value: string, unit: string): string | null {
  const trimmedValue = value.trim();
  // EMPTY_FORM carries default units even when no amount is set, so ignore the unit unless a value exists.
  if (!trimmedValue) return null;
  const trimmedUnit = unit.trim();
  return trimmedUnit ? `${trimmedValue} ${trimmedUnit}` : trimmedValue;
}

/** Return the trimmed display value for a medication field, or null when missing or ambiguous. */
export function fieldValue(s: Suggestion, field: MedField): string | null {
  if (isAmbiguous(s, field)) return null;
  const f = s.form;
  switch (field) {
    case "name":
      return f.name.trim() || null;
    case "strength":
      return formatQuantity(f.strengthValue, f.strengthUnit);
    case "dose":
      return formatQuantity(f.doseValue, f.doseUnit);
    case "frequency":
      return f.frequency.trim() || null;
    case "weekday":
      return f.weekday.trim() || null;
    case "mealTiming": {
      const text = [f.mealRelation.trim(), f.meal.trim()].filter(Boolean).join(" ");
      return text || null;
    }
    case "explicitTimes":
      return f.times.trim() || null;
    case "startDate":
      return f.startDate.trim() || null;
  }
}

function compareField(
  visit: Suggestion | null,
  document: Suggestion | null,
  field: MedField,
): FieldComparison | null {
  const visitVal = visit ? fieldValue(visit, field) : null;
  const docVal = document ? fieldValue(document, field) : null;
  const ambiguous = (visit ? isAmbiguous(visit, field) : false) || (document ? isAmbiguous(document, field) : false);

  // Check ambiguity before nullness because fieldValue maps ambiguous fields to null.
  if (ambiguous) return { field, visit: visitVal, document: docVal, outcome: "unclear" };
  if (visitVal === null && docVal === null) return null;
  if (visitVal !== null && docVal === null) return { field, visit: visitVal, document: null, outcome: "only_visit" };
  if (visitVal === null && docVal !== null) return { field, visit: null, document: docVal, outcome: "only_document" };
  if (visitVal === docVal) return { field, visit: visitVal, document: docVal, outcome: "agree" };
  return { field, visit: visitVal, document: docVal, outcome: "differ" };
}

function buildMedicineComparison(
  key: string,
  visit: Suggestion | null,
  document: Suggestion | null,
): MedicineComparison {
  const fields: FieldComparison[] = [];
  for (const field of MED_FIELDS) {
    const compared = compareField(visit, document, field);
    if (compared) fields.push(compared);
  }
  const hasConflict = fields.some((f) => f.outcome === "differ" || f.outcome === "unclear");
  const outcome = hasConflict
    ? "conflict"
    : visit && document
      ? "agree"
      : visit
        ? "only_visit"
        : "only_document";

  return {
    key,
    visitId: visit ? visit.id : null,
    documentId: document ? document.id : null,
    fields,
    outcome,
  };
}

function suggestionKey(s: Suggestion): string {
  const name = fieldValue(s, "name");
  return name ? medicineKey(name) : "";
}

/** Compare spoken visit suggestions and document suggestions field by field without merging evidence. */
export function compareSources(
  visit: readonly Suggestion[],
  document: readonly Suggestion[],
): MedicineComparison[] {
  const docKeys = document.map(suggestionKey);
  const pairedDocIndices = new Set<number>();
  const out: MedicineComparison[] = [];

  for (const v of visit) {
    const key = suggestionKey(v);
    let matchedDoc: Suggestion | null = null;
    if (key) {
      const idx = docKeys.findIndex((dk, i) => dk === key && !pairedDocIndices.has(i));
      if (idx !== -1) {
        pairedDocIndices.add(idx);
        matchedDoc = document[idx];
      }
    }
    out.push(buildMedicineComparison(key, v, matchedDoc));
  }

  for (let i = 0; i < document.length; i++) {
    if (!pairedDocIndices.has(i)) {
      out.push(buildMedicineComparison(docKeys[i], null, document[i]));
    }
  }

  return out;
}

/** Check whether a user resolution still applies to the current visit revision, document version, and chosen value. */
export function resolutionStillValid(
  r: Resolution,
  now: { visitRevision: number; documentVersion: string | null; current: MedicineComparison[] },
): boolean {
  if (now.visitRevision !== r.visitRevision) return false;
  if (now.documentVersion === null || now.documentVersion !== r.documentVersion) return false;

  const med = now.current.find((m) => m.key === r.key);
  if (!med) return false;

  const fieldComp = med.fields.find((f) => f.field === r.field);
  if (!fieldComp) return false;

  const currentValue = r.chosen === "visit" ? fieldComp.visit : fieldComp.document;
  return currentValue === r.value;
}
