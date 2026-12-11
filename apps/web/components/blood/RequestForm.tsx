"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import { Steps } from "@/components/ui/Steps";
import { createRequest, neededByAllowed, type BloodError, type RequestSummary } from "@/lib/account/blood";
import type { AccountUser } from "@/lib/account/client";
import { BLOOD_COMPONENTS, BLOOD_GROUPS, KERALA_DISTRICTS, type BloodComponent, type BloodGroup, type DistrictCode } from "@/lib/blood/constants";
import { useT } from "@/lib/i18n/context";
import { ContactEditor, RequestDetails, RequestError } from "./RequestUI";
import styles from "./request.module.css";

const headings = ["bloodRequest.step.need", "bloodRequest.step.where", "bloodRequest.step.review"] as const;

export function RequestForm({ account, onCreated }: { account: AccountUser; onCreated: (request: RequestSummary) => void }) {
  const session = useSession();
  const t = useT();
  const [step, setStep] = useState(0);
  const [group, setGroup] = useState<BloodGroup | "">("");
  const [component, setComponent] = useState<BloodComponent | "">("");
  const [units, setUnits] = useState("1");
  const [hospital, setHospital] = useState("");
  const [district, setDistrict] = useState<DistrictCode | "">("");
  const [time, setTime] = useState("");
  const [contact, setContact] = useState(account);
  const [ack, setAck] = useState(false);
  const [editingContact, setEditingContact] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<BloodError | null>(null);
  const changed = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { if (changed.current) heading.current?.focus(); }, [step]);

  const count = Number(units);
  const local = new Date(time);
  const neededBy = Number.isFinite(local.getTime()) ? local.toISOString() : "";
  const needsReady = group && component && Number.isInteger(count) && count >= 1 && count <= 6;
  const placeReady = hospital.trim().length >= 2 && district && neededByAllowed(neededBy);
  const review = needsReady && placeReady && group && component && district
    ? { bloodGroup: group, component, units: count, hospital: hospital.trim(), district, neededBy }
    : null;

  function go(to: number) {
    changed.current = true;
    setAck(false);
    setError(null);
    setEditingContact(false);
    setStep(to);
  }

  async function submit() {
    if (saving || editingContact || !review || !ack || !contact.name || !contact.phone || session.signal.aborted) return;
    setSaving(true);
    setError(null);
    const result = await createRequest({ ...review, neverPayAcknowledged: ack }, session.signal);
    if (session.signal.aborted) return;
    setSaving(false);
    if (result.ok) onCreated(result.value);
    else setError(result.code);
  }

  return (
    <section className={`card glass ${styles.card}`}>
      <Steps at={step + 1} of={3} />
      <h2 ref={heading} tabIndex={-1}>{t(headings[step]!)}</h2>
      {step === 0 && (
        <>
          <fieldset className="field">
            <legend>{t("bloodRequest.bloodGroup")}</legend>
            <div className={styles.groups}>
              {BLOOD_GROUPS.map((value) => (
                <label className={styles.group} key={value}>
                  <input type="radio" name="request-blood-group" checked={group === value} onChange={() => setGroup(value)} />
                  {value}
                </label>
              ))}
            </div>
          </fieldset>
          <div className={styles.fields}>
            <label className="field">{t("bloodRequest.component")}
              <select value={component} onChange={(e) => setComponent(e.target.value as BloodComponent | "")}>
                <option value="">{t("bloodRequest.select")}</option>
                {BLOOD_COMPONENTS.map((c) => <option key={c} value={c}>{t(`bloodCompose.component.${c}`)}</option>)}
              </select>
            </label>
            <label className="field">{t("bloodRequest.units")}
              <input type="number" inputMode="numeric" min={1} max={6} step={1} value={units} onChange={(e) => setUnits(e.target.value)} />
            </label>
          </div>
        </>
      )}
      {step === 1 && (
        <>
          <label className="field">{t("bloodRequest.hospital")}
            <input type="text" autoComplete="off" maxLength={120} value={hospital} onChange={(e) => setHospital(e.target.value)} />
          </label>
          <div className={styles.fields}>
            <label className="field">{t("bloodRequest.district")}
              <select value={district} onChange={(e) => setDistrict(e.target.value as DistrictCode | "")}>
                <option value="">{t("bloodRequest.select")}</option>
                {KERALA_DISTRICTS.map(({ code }) => <option key={code} value={code}>{t(`bloodCompose.district.${code}`)}</option>)}
              </select>
            </label>
            <label className="field">{t("bloodRequest.neededBy")}
              <input type="datetime-local" value={time} onChange={(e) => setTime(e.target.value)} aria-describedby="request-needed-by-hint" />
            </label>
          </div>
          <p className="muted" id="request-needed-by-hint">{t("bloodRequest.timeHint")}</p>
        </>
      )}
      {step === 2 && (
        <>
          {review && <RequestDetails request={review} />}
          <ContactEditor user={contact} onSaved={setContact} onEditingChange={setEditingContact} />
          <p className="muted">{t("bloodRequest.share")}</p>
          <label className="choice">
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} />
            <span>{t("bloodRequest.ack")}</span>
          </label>
        </>
      )}
      {error && <RequestError code={error} />}
      <div className="actions">
        {step > 0 && <button type="button" className="button" disabled={saving} onClick={() => go(step - 1)}>{t("bloodRequest.back")}</button>}
        {step < 2 ? (
          <button type="button" className="button button-primary" disabled={step === 0 ? !needsReady : !placeReady} onClick={() => go(step + 1)}>
            {t("bloodRequest.next")} <ArrowRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className="button button-primary" disabled={saving || editingContact || !review || !ack || !contact.name || !contact.phone}
            onClick={() => void submit()}>{t("bloodRequest.submit")}</button>
        )}
      </div>
    </section>
  );
}
