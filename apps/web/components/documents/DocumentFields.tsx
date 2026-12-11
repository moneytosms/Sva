"use client";

import { DOCUMENT_TYPES, type DocumentType, MAX_FACILITY_CHARS, MAX_NOTES_CHARS } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import { TYPE_KEY } from "./labels";

export type Fields = { type: DocumentType | null; docDate: string; validUntil: string; facility: string; notes: string };
export const EMPTY_FIELDS: Fields = { type: null, docDate: "", validUntil: "", facility: "", notes: "" };

export const clean = (s: string) => (s.trim() === "" ? null : s.trim());

// Shared by the add sheet and the edit form. No type is preselected.
export function DocumentFields({ value, today, onChange, idPrefix }: { value: Fields; today: string; onChange: (f: Fields) => void; idPrefix: string }) {
  const t = useT();
  const set = (p: Partial<Fields>) => onChange({ ...value, ...p });
  return (
    <div className="form">
      <p className="step-question" id={`${idPrefix}-type`}>
        {t("documents.field.type")}
      </p>
      <div className="chip-row" role="radiogroup" aria-labelledby={`${idPrefix}-type`}>
        {DOCUMENT_TYPES.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={value.type === d} className="chip" onClick={() => set({ type: d })}>
            {t(TYPE_KEY[d])}
          </button>
        ))}
      </div>
      <label className="field-label" htmlFor={`${idPrefix}-date`}>
        {t("documents.field.date")}
      </label>
      <input id={`${idPrefix}-date`} type="date" className="input" max={today} value={value.docDate} onChange={(e) => set({ docDate: e.target.value })} />
      <label className="field-label" htmlFor={`${idPrefix}-valid-until`}>
        {t("documents.validUntil")}
      </label>
      <input id={`${idPrefix}-valid-until`} type="date" className="input" value={value.validUntil} onChange={(e) => set({ validUntil: e.target.value })} />
      <label className="field-label" htmlFor={`${idPrefix}-facility`}>
        {t("documents.field.facility")}
      </label>
      <input id={`${idPrefix}-facility`} type="text" className="input" maxLength={MAX_FACILITY_CHARS} value={value.facility} onChange={(e) => set({ facility: e.target.value })} />
      <label className="field-label" htmlFor={`${idPrefix}-notes`}>
        {t("documents.field.notes")}
      </label>
      <textarea
        id={`${idPrefix}-notes`}
        className="textarea"
        maxLength={MAX_NOTES_CHARS}
        value={value.notes}
        aria-describedby={`${idPrefix}-notes-hint`}
        onChange={(e) => set({ notes: e.target.value })}
      />
      <span id={`${idPrefix}-notes-hint`} className="hint">
        {t("documents.notesHint")}
      </span>
    </div>
  );
}
