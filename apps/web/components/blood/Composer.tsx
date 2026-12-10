"use client";

import { Copy, MessageCircle, MessageSquareText, Send, Share2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { BLOOD_COMPONENTS, BLOOD_GROUPS, type BloodComponent, type BloodGroup, type DistrictCode, KERALA_DISTRICTS } from "@/lib/blood/constants";
import { composeBloodRequest, shareLinks } from "@/lib/blood/compose";
import { toast } from "sonner";
import { useI18n, useLocaleLoad } from "@/lib/i18n/context";
import { toShort } from "@/lib/i18n/t";
import type { ShortLocale } from "@/lib/i18n/types";
import { NeverPay } from "./NeverPay";
import { Pointers } from "./Pointers";

// Language names are shown in their own script, never translated.
const LANGS: { code: ShortLocale; name: string; full: "en-IN" | "ml-IN" | "hi-IN" }[] = [
  { code: "en", name: "English", full: "en-IN" },
  { code: "ml", name: "മലയാളം", full: "ml-IN" },
  { code: "hi", name: "हिन्दी", full: "hi-IN" },
];
const UNITS = [1, 2, 3, 4, 5, 6];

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

  const text = useMemo(() => {
    if (!group || !component || !district || !date || !hospital.trim()) return "";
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
    <section className="card glass" aria-labelledby="blood-compose">
      <h2 className="section-heading" id="blood-compose">
        {t("bloodCompose.title")}
      </h2>
      <div className="form">
        <label className="field">
          <span className="field-label">{t("bloodCompose.field.language")}</span>
          <select
            className="select"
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
        </label>
        <label className="field">
          <span className="field-label">{t("bloodCompose.field.group")}</span>
          <select className="select" value={group} onChange={(e) => setGroup(e.target.value as BloodGroup | "")}>
            <option value="">{t("bloodCompose.choose")}</option>
            {BLOOD_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">{t("bloodCompose.field.component")}</span>
          <select className="select" value={component} onChange={(e) => setComponent(e.target.value as BloodComponent | "")}>
            <option value="">{t("bloodCompose.choose")}</option>
            {BLOOD_COMPONENTS.map((c) => (
              <option key={c} value={c}>
                {t(`bloodCompose.component.${c}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">{t("bloodCompose.field.units")}</span>
          <select className="select" value={units} onChange={(e) => setUnits(Number(e.target.value))}>
            {UNITS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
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
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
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

      <h3 className="section-heading">{t("bloodCompose.preview")}</h3>
      <p className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </p>
      {text ? (
        <pre ref={pre} lang={msgLocale} style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: 0, font: "inherit" }}>
          {text}
        </pre>
      ) : (
        <p className="hint">{t("bloodCompose.incomplete")}</p>
      )}
      {links && (
        <div className="actions">
          <button type="button" className="button" onClick={copy}>
            <Copy size={18} strokeWidth={1.75} aria-hidden="true" />
            {t("bloodCompose.copy")}
          </button>
          <a className="button" href={links.whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={18} strokeWidth={1.75} aria-hidden="true" />
            {t("bloodCompose.whatsapp")}
          </a>
          <a className="button" href={links.telegram} target="_blank" rel="noopener noreferrer">
            <Send size={18} strokeWidth={1.75} aria-hidden="true" />
            {t("bloodCompose.telegram")}
          </a>
          <a className="button" href={links.sms}>
            <MessageSquareText size={18} strokeWidth={1.75} aria-hidden="true" />
            {t("bloodCompose.sms")}
          </a>
          {canShare && (
            <button type="button" className="button" onClick={() => navigator.share({ text }).catch(() => undefined)}>
              <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("bloodCompose.share")}
            </button>
          )}
        </div>
      )}
    </section>
    <NeverPay />
    <Pointers />
    </>
  );
}
