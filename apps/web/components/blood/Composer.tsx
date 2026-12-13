"use client";

import { Copy, Minus, Plus, Share2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BLOOD_COMPONENTS, BLOOD_GROUPS, type BloodComponent, type BloodGroup, type DistrictCode, KERALA_DISTRICTS } from "@/lib/blood/constants";
import { composeBloodRequest, isPastDate, localToday, missingFields, shareLinks } from "@/lib/blood/compose";
import { useI18n, useLocaleLoad } from "@/lib/i18n/context";
import { toShort } from "@/lib/i18n/t";
import type { ShortLocale } from "@/lib/i18n/types";
import styles from "./blood.module.css";
import { NeverPay } from "./NeverPay";

// Language names are shown in their own script, never translated.
const LANGS: { code: ShortLocale; name: string; full: "en-IN" | "ml-IN" | "hi-IN" }[] = [
  { code: "en", name: "English", full: "en-IN" },
  { code: "ml", name: "മലയാളം", full: "ml-IN" },
  { code: "hi", name: "हिन्दी", full: "hi-IN" },
];
const MAX_UNITS = 6;

function Pills<V extends string>({ name, legend, value, options, onChange, cols }: { name: string; legend: string; value: V | ""; options: [V, string][]; onChange: (v: V) => void; cols?: 2 }) {
  return (
    <fieldset className="field">
      <legend className="field-label">{legend}</legend>
      <div className={`${styles.pills} ${cols === 2 ? styles.pills2 : ""}`}>
        {options.map(([v, label]) => (
          <label key={v} className={styles.pill}>
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// State lives here only: nothing is written to storage, IndexedDB or the URL, and it clears on unmount.
export function Composer() {
  const { t, locale } = useI18n();
  const [msgLocale, setMsgLocale] = useState<ShortLocale>(toShort(locale));
  const [group, setGroup] = useState<BloodGroup | "">("");
  const [component, setComponent] = useState<BloodComponent | "">("");
  const [units, setUnits] = useState(1);
  const [hospital, setHospital] = useState("");
  const [district, setDistrict] = useState<DistrictCode | "">("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [announce, setAnnounce] = useState("");
  const pre = useRef<HTMLPreElement>(null);
  const loaded = useLocaleLoad(LANGS.find((l) => l.code === msgLocale)!.full);
  // Read once per render so the picker's lower bound follows the calendar day.
  const today = localToday();
  const missing = missingFields({ group, component, hospital, district, date });
  const past = isPastDate(date, today);

  const text = useMemo(() => {
    if (!group || !component || !district || !date || !hospital.trim() || isPastDate(date, localToday())) return "";
    return composeBloodRequest(
      { group, component, units, hospital, district, neededByDate: date, neededByTime: time || null, contactName: name.trim() || null, contactPhone: phone.trim() || null },
      msgLocale,
    ).text;
  }, [group, component, units, hospital, district, date, time, name, phone, msgLocale, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const links = text ? shareLinks(text) : null;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  function copy() {
    const done = () => toast(t("bloodCompose.copied"));
    const fallback = () => {
      if (pre.current) window.getSelection()?.selectAllChildren(pre.current);
      toast(t("bloodCompose.copyFailed"));
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  }

  return (
    <>
      <section className="card glass" aria-label={t("bloodCompose.title")}>
        <div className="form">
          <Pills name="group" legend={t("bloodCompose.field.group")} value={group} options={BLOOD_GROUPS.map((g) => [g, g])} onChange={setGroup} />
          <Pills
            name="component"
            legend={t("bloodCompose.field.component")}
            value={component}
            options={BLOOD_COMPONENTS.map((c) => [c, t(`bloodCompose.component.${c}`)])}
            onChange={setComponent}
            cols={2}
          />
          <div className="field" role="group" aria-labelledby="blood-units">
            <span className="field-label" id="blood-units">
              {t("bloodCompose.field.units")}
            </span>
            <div className={styles.stepper}>
              <button type="button" className="button" aria-label={t("bloodCompose.unitsLess")} disabled={units <= 1} onClick={() => setUnits(units - 1)}>
                <Minus size={22} strokeWidth={2} aria-hidden="true" />
              </button>
              <output aria-live="polite" aria-labelledby="blood-units">
                {units}
              </output>
              <button type="button" className="button" aria-label={t("bloodCompose.unitsMore")} disabled={units >= MAX_UNITS} onClick={() => setUnits(units + 1)}>
                <Plus size={22} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
          <label className="field">
            <span className="field-label">{t("bloodCompose.field.hospital")}</span>
            <input className="input" type="text" maxLength={80} autoComplete="off" value={hospital} onChange={(e) => setHospital(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">{t("bloodCompose.field.district")}</span>
            <select className="select" value={district} onChange={(e) => setDistrict(e.target.value as DistrictCode | "")}>
              <option value="">{t("bloodCompose.choose")}</option>
              {KERALA_DISTRICTS.map((d) => (
                <option key={d.code} value={d.code}>
                  {t(`bloodCompose.district.${d.code}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">{t("bloodCompose.field.date")}</span>
            <input
              className="input"
              type="date"
              min={today}
              value={date}
              aria-invalid={past || undefined}
              aria-describedby={past ? "blood-compose-past" : undefined}
              onChange={(e) => setDate(e.target.value)}
            />
            {past && (
              <span className="hint" id="blood-compose-past">
                {t("bloodCompose.pastDate")}
              </span>
            )}
          </label>
          <details className={styles.more}>
            <summary>{t("bloodCompose.contactToggle")}</summary>
            <div className={styles.contactBody}>
              <label className="field">
                <span className="field-label">{t("bloodCompose.field.time")}</span>
                <input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">{t("bloodCompose.field.contactName")}</span>
                <input className="input" type="text" maxLength={60} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">{t("bloodCompose.field.contactPhone")}</span>
                <input className="input" type="tel" maxLength={20} autoComplete="off" aria-describedby="blood-compose-warn" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <p className="hint" id="blood-compose-warn">
                {t("bloodCompose.contactWarn")}
              </p>
            </div>
          </details>
        </div>

        <div className={styles.previewHead}>
          <h3 className="section-heading">{t("bloodCompose.preview")}</h3>
          <select
            className="select"
            aria-label={t("bloodCompose.field.language")}
            value={msgLocale}
            onChange={(e) => {
              const next = LANGS.find((l) => l.code === e.target.value)!;
              setMsgLocale(next.code);
              setAnnounce(next.name);
            }}
          >
            {LANGS.map((l) => (
              <option key={l.code} value={l.code} lang={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <p className="visually-hidden" role="status" aria-live="polite">
          {announce}
        </p>
        {text ? (
          <pre ref={pre} lang={msgLocale} className={styles.bubble}>
            {text}
          </pre>
        ) : (
          <p className="hint">
            {missing.length > 0 ? t("bloodCompose.missing", { fields: missing.map((f) => t(`bloodCompose.field.${f}`)).join(", ") }) : t("bloodCompose.pastDate")}
          </p>
        )}
        {links && (
          <div className={styles.send}>
            {canShare ? (
              <button type="button" className="button button-primary" onClick={() => navigator.share({ text }).catch(() => undefined)}>
                <Share2 size={20} strokeWidth={1.75} aria-hidden="true" />
                {t("bloodCompose.share")}
              </button>
            ) : (
              <a className="button button-primary" href={links.whatsapp} target="_blank" rel="noopener noreferrer">
                {t("bloodCompose.whatsapp")}
              </a>
            )}
            <button type="button" className="button" onClick={copy}>
              <Copy size={20} strokeWidth={1.75} aria-hidden="true" />
              {t("bloodCompose.copy")}
            </button>
            <div className={styles.secondary}>
              {canShare && (
                <a className="button" href={links.whatsapp} target="_blank" rel="noopener noreferrer">
                  {t("bloodCompose.whatsapp")}
                </a>
              )}
              <a className="button" href={links.telegram} target="_blank" rel="noopener noreferrer">
                {t("bloodCompose.telegram")}
              </a>
              <a className="button" href={links.sms}>
                {t("bloodCompose.sms")}
              </a>
            </div>
          </div>
        )}
      </section>
      <NeverPay />
    </>
  );
}
