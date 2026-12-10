"use client";

import { useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { LANGUAGES } from "@/components/settings/LanguageSection";
import type { MedicationPlan } from "@/lib/db/plans";
import type { LocaleCode, Profile } from "@/lib/db/profiles";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { fmtQty } from "@/lib/plan/format";
import {
  EMPTY_EMERGENCY_CARD,
  type CardContact,
  type CardShow,
  type EmergencyCardDetails,
} from "@/lib/plan/visitPreparation";
import { EmergencyDictation } from "./EmergencyDictation";

const DICTATION_FIELDS = [
  { key: "bloodGroup", labelKey: "visit.emergency.field.bloodGroup", max: 20 },
  { key: "allergies", labelKey: "visit.emergency.field.allergies", max: 160 },
  { key: "conditions", labelKey: "visit.emergency.field.conditions", max: 160 },
  { key: "contactName", labelKey: "visit.emergency.field.contactName", max: 60 },
  { key: "contactPhone", labelKey: "visit.emergency.field.contactPhone", max: 40 },
] as const;

type DictationField = (typeof DICTATION_FIELDS)[number]["key"];

const writeDictationField = (card: EmergencyCardDetails, key: DictationField, value: string): EmergencyCardDetails => {
  if (key === "contactName" || key === "contactPhone") {
    const first = card.contacts[0] ?? { name: "", phone: "", relation: "" };
    const updated = key === "contactName" ? { ...first, name: value } : { ...first, phone: value };
    return { ...card, contacts: [updated, ...card.contacts.slice(1)] };
  }
  return { ...card, [key]: value };
};

const medLabel = (plan: MedicationPlan) => [plan.nameRaw, fmtQty(plan.strength)].filter(Boolean).join(" ");

function ShowSwitch({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  const t = useT();
  return (
    <label className="switch-row">
      <span>{t("visit.emergency.showOnCard")}</span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label={label}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

export function CardEditor({
  profile,
  medicines,
  onClose,
}: {
  profile: Profile;
  medicines: MedicationPlan[] | null;
  onClose: () => void;
}) {
  const t = useT();
  const { saveEmergencyCard } = useProfiles();
  const session = useSession();
  const currentYear = new Date().getFullYear();

  const [draft, setDraft] = useState<EmergencyCardDetails>(() => {
    const saved = profile.emergencyCard;
    if (!saved) return EMPTY_EMERGENCY_CARD;
    return {
      showName: saved.showName,
      bloodGroup: saved.bloodGroup,
      allergies: saved.allergies,
      conditions: saved.conditions,
      birthYear: saved.birthYear,
      contacts: saved.contacts.length ? saved.contacts : [],
      preferredHospital: saved.preferredHospital,
      notes: saved.notes,
      cardLocale: saved.cardLocale,
      show: saved.show,
      medicationIds: saved.medicationIds,
    };
  });
  const [birthYearText, setBirthYearText] = useState<string>(() =>
    profile.emergencyCard?.birthYear !== undefined ? String(profile.emergencyCard.birthYear) : "",
  );
  const [dictationField, setDictationField] = useState<DictationField>("allergies");
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | "">("");

  const isShown = (key: keyof CardShow) => draft.show?.[key] !== false;
  const setShown = (key: keyof CardShow, value: boolean) =>
    setDraft((current) => ({ ...current, show: { ...current.show, [key]: value } }));

  const updateContact = (index: number, patch: Partial<CardContact>) => {
    setDraft((current) => ({
      ...current,
      contacts: current.contacts.map((contact, idx) => (idx === index ? { ...contact, ...patch } : contact)),
    }));
  };

  const addContact = () => {
    setDraft((current) =>
      current.contacts.length >= 4
        ? current
        : { ...current, contacts: [...current.contacts, { name: "", phone: "", relation: "" }] },
    );
  };

  const removeContact = (index: number) => {
    setDraft((current) => ({
      ...current,
      contacts: current.contacts.filter((_, idx) => idx !== index),
    }));
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || recording) return;

    const trimmedYear = birthYearText.trim();
    let parsedYear: number | undefined;
    if (trimmedYear !== "") {
      if (!/^\d{4}$/.test(trimmedYear)) {
        setError("visit.emergency.invalidBirthYear");
        return;
      }
      const year = Number(trimmedYear);
      if (year < 1900 || year > currentYear) {
        setError("visit.emergency.invalidBirthYear");
        return;
      }
      parsedYear = year;
    }

    const cleanedContacts = draft.contacts
      .map((contact) => ({
        name: contact.name.trim(),
        phone: contact.phone.trim(),
        relation: contact.relation.trim(),
      }))
      .filter((contact) => contact.name || contact.phone || contact.relation);

    const nextDraft: EmergencyCardDetails = {
      ...draft,
      birthYear: parsedYear,
      contacts: cleanedContacts,
    };

    setSaving(true);
    setError("");
    try {
      await saveEmergencyCard(session, nextDraft);
      if (!session.signal.aborted) onClose();
    } catch {
      if (!session.signal.aborted) setError("visit.emergency.saveError");
    } finally {
      if (!session.signal.aborted) setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={save}>
      <label className="switch-row">
        <span>{t("visit.emergency.showName", { name: profile.displayName })}</span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={draft.showName}
          onChange={(event) => setDraft({ ...draft, showName: event.target.checked })}
        />
      </label>

      <div className="field">
        <label className="field-label" htmlFor="emergency-card-locale">
          {t("visit.emergency.cardLanguage")}
        </label>
        <select
          id="emergency-card-locale"
          className="select"
          disabled={recording || saving}
          value={draft.cardLocale ?? profile.locale}
          onChange={(event) => setDraft({ ...draft, cardLocale: event.target.value as LocaleCode })}
        >
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} lang={l.lang}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="emergency-voice-field" className="field-label">
          {t("visit.emergency.dictateField")}
        </label>
        <select
          id="emergency-voice-field"
          className="select"
          disabled={recording || saving}
          value={dictationField}
          onChange={(event) => setDictationField(event.target.value as DictationField)}
        >
          {DICTATION_FIELDS.map(({ key, labelKey }) => (
            <option key={key} value={key}>
              {t(labelKey)}
            </option>
          ))}
        </select>
        <EmergencyDictation
          locale={profile.locale}
          disabled={saving}
          onActive={setRecording}
          onText={(text) => {
            const max = DICTATION_FIELDS.find((item) => item.key === dictationField)!.max;
            if (text.length > max) {
              setError("visit.emergency.tooLong");
              return;
            }
            setDraft((current) => writeDictationField(current, dictationField, text));
            setError("");
          }}
        />
        <p className="hint">{t("visit.emergency.checkValue")}</p>
      </div>

      <div className="field emergency-editor-group">
        <label className="field-label" htmlFor="emergency-birthYear">
          {t("visit.emergency.field.birthYear")}
        </label>
        <input
          id="emergency-birthYear"
          className="input"
          type="number"
          inputMode="numeric"
          min={1900}
          max={currentYear}
          disabled={recording}
          value={birthYearText}
          onChange={(event) => setBirthYearText(event.target.value)}
        />
        <p className="hint">{t("visit.emergency.birthYearHint")}</p>
        <ShowSwitch
          checked={isShown("age")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.age") })}
          onChange={(checked) => setShown("age", checked)}
        />
      </div>

      <div className="field emergency-editor-group">
        <label className="field-label" htmlFor="emergency-bloodGroup">
          {t("visit.emergency.field.bloodGroup")}
        </label>
        <input
          id="emergency-bloodGroup"
          className="input"
          type="text"
          disabled={recording}
          maxLength={20}
          value={draft.bloodGroup}
          onChange={(event) => setDraft({ ...draft, bloodGroup: event.target.value })}
        />
        <ShowSwitch
          checked={isShown("bloodGroup")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.bloodGroup") })}
          onChange={(checked) => setShown("bloodGroup", checked)}
        />
      </div>

      <div className="field emergency-editor-group">
        <label className="field-label" htmlFor="emergency-allergies">
          {t("visit.emergency.field.allergies")}
        </label>
        <input
          id="emergency-allergies"
          className="input"
          type="text"
          disabled={recording}
          maxLength={160}
          value={draft.allergies}
          onChange={(event) => setDraft({ ...draft, allergies: event.target.value })}
        />
        <ShowSwitch
          checked={isShown("allergies")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.allergies") })}
          onChange={(checked) => setShown("allergies", checked)}
        />
      </div>

      <div className="field emergency-editor-group">
        <label className="field-label" htmlFor="emergency-conditions">
          {t("visit.emergency.field.conditions")}
        </label>
        <input
          id="emergency-conditions"
          className="input"
          type="text"
          disabled={recording}
          maxLength={160}
          value={draft.conditions}
          onChange={(event) => setDraft({ ...draft, conditions: event.target.value })}
        />
        <ShowSwitch
          checked={isShown("conditions")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.conditions") })}
          onChange={(checked) => setShown("conditions", checked)}
        />
      </div>

      <fieldset className="field emergency-editor-group">
        <legend className="field-label">{t("visit.emergency.contactsLegend")}</legend>
        <ShowSwitch
          checked={isShown("contacts")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.contact") })}
          onChange={(checked) => setShown("contacts", checked)}
        />
        {draft.contacts.map((contact, index) => (
          <div key={index} className="emergency-contact-card">
            <div className="card-head">
              <span className="row-title">{t("visit.emergency.contactNumber", { index: index + 1 })}</span>
              <button
                type="button"
                className="button button-small"
                disabled={recording || saving}
                aria-label={t("visit.emergency.removeContactAria", { index: index + 1 })}
                onClick={() => removeContact(index)}
              >
                {t("visit.emergency.removeContact")}
              </button>
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`emergency-contact-${index}-name`}>
                {t("visit.emergency.field.contactName")}
              </label>
              <input
                id={`emergency-contact-${index}-name`}
                className="input"
                type="text"
                disabled={recording}
                maxLength={60}
                value={contact.name}
                onChange={(event) => updateContact(index, { name: event.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`emergency-contact-${index}-relation`}>
                {t("visit.emergency.contactRelation")}
              </label>
              <input
                id={`emergency-contact-${index}-relation`}
                className="input"
                type="text"
                disabled={recording}
                maxLength={30}
                value={contact.relation}
                onChange={(event) => updateContact(index, { relation: event.target.value })}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor={`emergency-contact-${index}-phone`}>
                {t("visit.emergency.field.contactPhone")}
              </label>
              <input
                id={`emergency-contact-${index}-phone`}
                className="input"
                type="tel"
                disabled={recording}
                maxLength={40}
                value={contact.phone}
                onChange={(event) => updateContact(index, { phone: event.target.value })}
              />
            </div>
          </div>
        ))}
        {draft.contacts.length < 4 && (
          <button type="button" className="button" disabled={recording || saving} onClick={addContact}>
            {t("visit.emergency.addContact")}
          </button>
        )}
      </fieldset>

      <div className="field emergency-editor-group">
        <label className="field-label" htmlFor="emergency-preferredHospital">
          {t("visit.emergency.field.hospital")}
        </label>
        <input
          id="emergency-preferredHospital"
          className="input"
          type="text"
          disabled={recording}
          maxLength={80}
          value={draft.preferredHospital}
          onChange={(event) => setDraft({ ...draft, preferredHospital: event.target.value })}
        />
        <ShowSwitch
          checked={isShown("preferredHospital")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.hospital") })}
          onChange={(checked) => setShown("preferredHospital", checked)}
        />
      </div>

      <div className="field emergency-editor-group">
        <label className="field-label" htmlFor="emergency-notes">
          {t("visit.emergency.field.notes")}
        </label>
        <textarea
          id="emergency-notes"
          className="input"
          rows={3}
          disabled={recording}
          maxLength={200}
          value={draft.notes}
          onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
        />
        <ShowSwitch
          checked={isShown("notes")}
          label={t("visit.emergency.showFieldOnCard", { label: t("visit.emergency.field.notes") })}
          onChange={(checked) => setShown("notes", checked)}
        />
      </div>

      <fieldset className="field emergency-editor-group">
        <legend className="field-label">{t("visit.emergency.medicinesLegend")}</legend>
        <ShowSwitch
          checked={isShown("medicines")}
          label={t("visit.emergency.medicinesShowToggle")}
          onChange={(checked) => setShown("medicines", checked)}
        />
        {!medicines?.length && <p className="hint">{t("visit.emergency.noMedicines")}</p>}
        {medicines?.map((med) => (
          <label key={med.id} className="choice">
            <input
              type="checkbox"
              checked={draft.medicationIds.includes(med.id)}
              disabled={draft.medicationIds.length >= 20 && !draft.medicationIds.includes(med.id)}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  medicationIds: event.target.checked
                    ? [...draft.medicationIds, med.id]
                    : draft.medicationIds.filter((id) => id !== med.id),
                })
              }
            />
            {medLabel(med)}
          </label>
        ))}
      </fieldset>

      {error && (
        <p className="notice" role="alert">
          {t(error)}
        </p>
      )}

      <div className="actions">
        <button className="button button-primary" type="submit" disabled={saving || recording}>
          {t("visit.emergency.save")}
        </button>
        <button className="button" type="button" disabled={saving} onClick={onClose}>
          {t("visit.emergency.cancel")}
        </button>
      </div>
    </form>
  );
}
