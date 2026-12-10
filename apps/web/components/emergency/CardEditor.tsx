"use client";

import { Mic } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { LANGUAGES } from "@/components/settings/LanguageSection";
import type { MedicationPlan } from "@/lib/db/plans";
import { cardRows } from "@/lib/emergency/card";
import type { LocaleCode, Profile } from "@/lib/db/profiles";
import { useT, useTFor } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { fmtQty } from "@/lib/plan/format";
import {
  EMPTY_EMERGENCY_CARD,
  type CardContact,
  type CardShow,
  type EmergencyCardDetails,
} from "@/lib/plan/visitPreparation";
import { CardView } from "./CardView";
import { EmergencyDictation } from "./EmergencyDictation";
import styles from "./EmergencyOverhaul.module.css";

type DictationKey =
  | "bloodGroup"
  | "allergies"
  | "conditions"
  | `contact:${number}:name`
  | `contact:${number}:phone`;

const medLabel = (plan: MedicationPlan) =>
  [plan.nameRaw, fmtQty(plan.strength)].filter(Boolean).join(" ");

function ShowSwitch({
  checked,
  label,
  compact = false,
  onChange,
}: {
  checked: boolean;
  label: string;
  compact?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const t = useT();
  return (
    <label
      className={compact ? `switch-row ${styles.inlineSwitch}` : "switch-row"}
    >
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
    profile.emergencyCard?.birthYear !== undefined
      ? String(profile.emergencyCard.birthYear)
      : "",
  );
  const [dictationKey, setDictationKey] = useState<DictationKey | null>(null);
  const dictationWrapRef = useRef<HTMLDivElement>(null);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<MessageKey | "">("");
  const [step, setStep] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);

  const isShown = (key: keyof CardShow) => draft.show?.[key] !== false;
  const setShown = (key: keyof CardShow, value: boolean) =>
    setDraft((current) => ({
      ...current,
      show: { ...current.show, [key]: value },
    }));

  const updateContact = (index: number, patch: Partial<CardContact>) => {
    setDraft((current) => ({
      ...current,
      contacts: current.contacts.map((contact, idx) =>
        idx === index ? { ...contact, ...patch } : contact,
      ),
    }));
  };

  const addContact = () => {
    setDraft((current) =>
      current.contacts.length >= 4
        ? current
        : {
            ...current,
            contacts: [
              ...current.contacts,
              { name: "", phone: "", relation: "" },
            ],
          },
    );
  };

  const removeContact = (index: number) => {
    setDraft((current) => ({
      ...current,
      contacts: current.contacts.filter((_, idx) => idx !== index),
    }));
  };

  const toggleDictation = (key: DictationKey) => {
    if (saving || recording) return;
    if (dictationKey === key) {
      setDictationKey(null);
      return;
    }
    flushSync(() => setDictationKey(key));
    dictationWrapRef.current
      ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?.click();
  };

  const renderInlineDictation = (
    key: DictationKey,
    max: number,
    onApply: (text: string) => void,
  ) => {
    if (dictationKey !== key) return null;
    return (
      <div ref={dictationWrapRef} className={styles.inlineDictation}>
        <EmergencyDictation
          locale={profile.locale}
          disabled={saving}
          onActive={setRecording}
          onText={(text) => {
            if (text.length > max) {
              setError("visit.emergency.tooLong");
              return;
            }
            onApply(text);
            setError("");
            setDictationKey(null);
          }}
        />
        <p className="hint">{t("visit.emergency.checkValue")}</p>
      </div>
    );
  };

  const micButton = (key: DictationKey, fieldLabel: string) => (
    <button
      type="button"
      className={styles.micBtn}
      disabled={saving || (recording && dictationKey !== key)}
      aria-label={t("visit.emergency.dictateAria", { label: fieldLabel })}
      aria-pressed={dictationKey === key}
      title={t("visit.emergency.dictateAria", { label: fieldLabel })}
      onClick={() => toggleDictation(key)}
    >
      <Mic size={15} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );

  // Preview shows the unsaved draft so each edit is visible without leaving the form.
  const cardLocale = draft.cardLocale ?? profile.locale;
  const cardT = useTFor(cardLocale);
  const previewYear = /^\d{4}$/.test(birthYearText.trim())
    ? Number(birthYearText.trim())
    : undefined;
  const previewRows = useMemo(
    () =>
      cardRows(
        { ...draft, birthYear: previewYear },
        { profile, medicines, now: new Date(), t: cardT },
      ),
    [draft, previewYear, profile, medicines, cardT],
  );

  const showControl = (key: keyof CardShow, label: string) => (
    <ShowSwitch
      compact
      checked={isShown(key)}
      label={t("visit.emergency.showFieldOnCard", { label })}
      onChange={(checked) => setShown(key, checked)}
    />
  );

  const textField = (
    key: "bloodGroup" | "allergies" | "conditions",
    id: string,
    label: string,
    max: number,
  ) => (
    <div className="field">
      <div className={styles.fieldHead}>
        <label className="field-label" htmlFor={id}>
          {label}
        </label>
        <div className={styles.fieldHeadControls}>
          {micButton(key, label)}
          {showControl(key, label)}
        </div>
      </div>
      <input
        id={id}
        className="input"
        type="text"
        disabled={recording}
        maxLength={max}
        value={draft[key]}
        onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
      />
      {renderInlineDictation(key, max, (text) =>
        setDraft((current) => ({ ...current, [key]: text })),
      )}
    </div>
  );

  const steps = [
    { id: "identity", label: t("visit.emergency.step.identity") },
    { id: "health", label: t("visit.emergency.step.health") },
    { id: "people", label: t("visit.emergency.step.people") },
    { id: "medicines", label: t("visit.emergency.step.medicines") },
  ] as const;
  const last = steps.length - 1;
  const busy = recording || saving;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || recording) return;

    const trimmedYear = birthYearText.trim();
    let parsedYear: number | undefined;
    if (trimmedYear !== "") {
      if (!/^\d{4}$/.test(trimmedYear)) {
        setError("visit.emergency.invalidBirthYear");
        setStep(0);
        return;
      }
      const year = Number(trimmedYear);
      if (year < 1900 || year > currentYear) {
        setError("visit.emergency.invalidBirthYear");
        setStep(0);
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
    <form className={styles.editorWrap} onSubmit={save} noValidate>
      <div className={styles.editorShell}>
        <div className={styles.editorForm}>
          <nav
            className={styles.stepNav}
            aria-label={t("visit.emergency.stepsAria")}
          >
            {steps.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={styles.stepTab}
                aria-current={index === step ? "step" : undefined}
                disabled={busy}
                onClick={() => setStep(index)}
              >
                <span className={styles.stepNum} aria-hidden="true">
                  {index + 1}
                </span>
                {item.label}
              </button>
            ))}
          </nav>
          <p className="row-meta" role="status">
            {t("visit.emergency.stepOf", { at: step + 1, of: steps.length })}:{" "}
            {steps[step].label}
          </p>

          {/* All sections stay mounted (hidden) so values, ids and dictation survive step changes. */}
          <div className={styles.section} hidden={step !== 0}>
            <label className={`switch-row ${styles.nameSwitch}`}>
              <span>
                {t("visit.emergency.showName", { name: profile.displayName })}
              </span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={draft.showName}
                onChange={(event) =>
                  setDraft({ ...draft, showName: event.target.checked })
                }
              />
            </label>

            <div className="field">
              <label className="field-label" htmlFor="emergency-card-locale">
                {t("visit.emergency.cardLanguage")}
              </label>
              <select
                id="emergency-card-locale"
                className="select"
                disabled={busy}
                value={draft.cardLocale ?? profile.locale}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    cardLocale: event.target.value as LocaleCode,
                  })
                }
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} lang={l.lang}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <div className={styles.fieldHead}>
                <label className="field-label" htmlFor="emergency-birthYear">
                  {t("visit.emergency.field.birthYear")}
                </label>
                <div className={styles.fieldHeadControls}>
                  {showControl("age", t("visit.emergency.field.age"))}
                </div>
              </div>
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
            </div>

            {textField(
              "bloodGroup",
              "emergency-bloodGroup",
              t("visit.emergency.field.bloodGroup"),
              20,
            )}
          </div>

          <div className={styles.section} hidden={step !== 1}>
            {textField(
              "allergies",
              "emergency-allergies",
              t("visit.emergency.field.allergies"),
              160,
            )}
            {textField(
              "conditions",
              "emergency-conditions",
              t("visit.emergency.field.conditions"),
              160,
            )}
            <div className="field">
              <div className={styles.fieldHead}>
                <label className="field-label" htmlFor="emergency-notes">
                  {t("visit.emergency.field.notes")}
                </label>
                <div className={styles.fieldHeadControls}>
                  {showControl("notes", t("visit.emergency.field.notes"))}
                </div>
              </div>
              <textarea
                id="emergency-notes"
                className="textarea"
                rows={3}
                disabled={recording}
                maxLength={200}
                value={draft.notes}
                onChange={(event) =>
                  setDraft({ ...draft, notes: event.target.value })
                }
              />
            </div>
          </div>

          <div className={styles.section} hidden={step !== 2}>
            <fieldset className={`field ${styles.group}`}>
              <div className={styles.fieldHead}>
                <legend className="field-label">
                  {t("visit.emergency.contactsLegend")}
                </legend>
                <div className={styles.fieldHeadControls}>
                  {showControl("contacts", t("visit.emergency.field.contact"))}
                </div>
              </div>
              {draft.contacts.map((contact, index) => {
                const nameKey: DictationKey = `contact:${index}:name`;
                const phoneKey: DictationKey = `contact:${index}:phone`;
                return (
                  <div key={index} className="emergency-contact-card">
                    <div className="card-head">
                      <span className="row-title">
                        {t("visit.emergency.contactNumber", {
                          index: index + 1,
                        })}
                      </span>
                      <button
                        type="button"
                        className="button button-small"
                        disabled={busy}
                        aria-label={t("visit.emergency.removeContactAria", {
                          index: index + 1,
                        })}
                        onClick={() => removeContact(index)}
                      >
                        {t("visit.emergency.removeContact")}
                      </button>
                    </div>
                    <div className={styles.contactFields}>
                      <div className="field">
                        <div className={styles.fieldHead}>
                          <label
                            className="field-label"
                            htmlFor={`emergency-contact-${index}-name`}
                          >
                            {t("visit.emergency.field.contactName")}
                          </label>
                          {micButton(
                            nameKey,
                            t("visit.emergency.field.contactName"),
                          )}
                        </div>
                        <input
                          id={`emergency-contact-${index}-name`}
                          className="input"
                          type="text"
                          disabled={recording}
                          maxLength={60}
                          value={contact.name}
                          onChange={(event) =>
                            updateContact(index, { name: event.target.value })
                          }
                        />
                        {renderInlineDictation(nameKey, 60, (text) =>
                          updateContact(index, { name: text }),
                        )}
                      </div>
                      <div className="field">
                        <label
                          className="field-label"
                          htmlFor={`emergency-contact-${index}-relation`}
                        >
                          {t("visit.emergency.contactRelation")}
                        </label>
                        <input
                          id={`emergency-contact-${index}-relation`}
                          className="input"
                          type="text"
                          disabled={recording}
                          maxLength={30}
                          value={contact.relation}
                          onChange={(event) =>
                            updateContact(index, {
                              relation: event.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="field">
                        <div className={styles.fieldHead}>
                          <label
                            className="field-label"
                            htmlFor={`emergency-contact-${index}-phone`}
                          >
                            {t("visit.emergency.field.contactPhone")}
                          </label>
                          {micButton(
                            phoneKey,
                            t("visit.emergency.field.contactPhone"),
                          )}
                        </div>
                        <input
                          id={`emergency-contact-${index}-phone`}
                          className="input"
                          type="tel"
                          disabled={recording}
                          maxLength={40}
                          value={contact.phone}
                          onChange={(event) =>
                            updateContact(index, { phone: event.target.value })
                          }
                        />
                        {renderInlineDictation(phoneKey, 40, (text) =>
                          updateContact(index, { phone: text }),
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {draft.contacts.length < 4 && (
                <button
                  type="button"
                  className="button"
                  disabled={busy}
                  onClick={addContact}
                >
                  {t("visit.emergency.addContact")}
                </button>
              )}
            </fieldset>

            <div className="field">
              <div className={styles.fieldHead}>
                <label
                  className="field-label"
                  htmlFor="emergency-preferredHospital"
                >
                  {t("visit.emergency.field.hospital")}
                </label>
                <div className={styles.fieldHeadControls}>
                  {showControl(
                    "preferredHospital",
                    t("visit.emergency.field.hospital"),
                  )}
                </div>
              </div>
              <input
                id="emergency-preferredHospital"
                className="input"
                type="text"
                disabled={recording}
                maxLength={80}
                value={draft.preferredHospital}
                onChange={(event) =>
                  setDraft({ ...draft, preferredHospital: event.target.value })
                }
              />
            </div>
          </div>

          <div className={styles.section} hidden={step !== 3}>
            <fieldset className={`field ${styles.group}`}>
              <div className={styles.fieldHead}>
                <legend className="field-label">
                  {t("visit.emergency.medicinesLegend")}
                </legend>
                <div className={styles.fieldHeadControls}>
                  <ShowSwitch
                    compact
                    checked={isShown("medicines")}
                    label={t("visit.emergency.medicinesShowToggle")}
                    onChange={(checked) => setShown("medicines", checked)}
                  />
                </div>
              </div>
              {!medicines?.length && (
                <p className="hint">{t("visit.emergency.noMedicines")}</p>
              )}
              {medicines?.map((med) => (
                <label key={med.id} className="choice">
                  <input
                    type="checkbox"
                    checked={draft.medicationIds.includes(med.id)}
                    disabled={
                      draft.medicationIds.length >= 20 &&
                      !draft.medicationIds.includes(med.id)
                    }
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
          </div>

          {error && (
            <p className="notice" role="alert">
              {t(error)}
            </p>
          )}

          <div className={`actions ${styles.stickyFooter}`}>
            <button
              className="button"
              type="button"
              disabled={saving}
              onClick={onClose}
            >
              {t("visit.emergency.cancel")}
            </button>
            <span className={styles.footerSpacer} />
            <button
              className="button"
              type="button"
              disabled={busy || step === 0}
              onClick={() => setStep(step - 1)}
            >
              {t("visit.emergency.back")}
            </button>
            {step < last ? (
              <button
                className="button button-primary"
                type="button"
                disabled={busy}
                onClick={() => setStep(step + 1)}
              >
                {t("visit.emergency.next")}
              </button>
            ) : (
              <button
                className="button button-primary"
                type="submit"
                disabled={busy}
              >
                {t("visit.emergency.save")}
              </button>
            )}
          </div>
        </div>

        <aside
          className={styles.previewPane}
          aria-label={t("visit.emergency.previewHeading")}
        >
          <button
            type="button"
            className={`button button-small ${styles.previewToggle}`}
            aria-expanded={previewOpen}
            onClick={() => setPreviewOpen(!previewOpen)}
          >
            {previewOpen
              ? t("visit.emergency.previewHide")
              : t("visit.emergency.previewShow")}
          </button>
          <div className={styles.previewBody} data-open={previewOpen}>
            <h3 className="field-label">
              {t("visit.emergency.previewHeading")}
            </h3>
            <CardView
              rows={previewRows}
              cardLocale={cardLocale}
              title={cardT("visit.emergency.heading")}
              subtitle={cardT("visit.emergency.medicalId")}
            />
          </div>
        </aside>
      </div>
    </form>
  );
}
