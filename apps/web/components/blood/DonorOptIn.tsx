"use client";

import { useEffect, useRef, useState } from "react";
import { type AccountErrorCode } from "@/lib/account/client";
import { type Donor, type DonorDraft, saveDonor, withdrawDonor } from "@/lib/account/donor";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { BLOOD_GROUPS, type BloodGroup, type DistrictCode, KERALA_DISTRICTS } from "@/lib/blood/constants";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/i18n/t";
import { localDateIn } from "@/lib/plan/dates";
import { useProfiles, useSession } from "../ProfileProvider";
import bloodStyles from "./blood.module.css";
import styles from "./donor.module.css";

export const donorErrorKey = (code: AccountErrorCode): MessageKey =>
  code === "NETWORK" || code === "ABORTED"
    ? "donor.error.network"
    : code === "RATE_LIMITED"
      ? "donor.error.rate"
      : code === "INVALID_INPUT"
        ? "donor.error.invalid"
        : code === "CONSENT_REQUIRED"
          ? "donor.error.consent"
          : "donor.error.generic";

// The server compares dates in IST, so the "not in the future" limit uses IST too.
export const todayIst = () => localDateIn(new Date(), "Asia/Kolkata");

type Sex = "male" | "female" | "other";
type StepId = "notice" | "group" | "district" | "sex" | "history" | "channels" | "review";
const STEPS: StepId[] = ["notice", "group", "district", "sex", "history", "channels", "review"];
const CHANNELS = ["push", "telegram"] as const;
type Channel = (typeof CHANNELS)[number];

const QUESTION: Record<StepId, MessageKey> = {
  notice: "donor.join.title",
  group: "donor.q.group",
  district: "donor.q.district",
  sex: "donor.q.sex",
  history: "donor.q.donated",
  channels: "donor.q.channels",
  review: "donor.q.review",
};

function Radios<V extends string>({ name, value, options, onChange }: { name: string; value: V | ""; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <fieldset className={`field ${bloodStyles.choices}`} aria-labelledby="donor-q">
      {options.map(([v, label]) => (
        <label key={v} className={`choice ${bloodStyles.big}`}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

// Held in component state only and cleared when the page unmounts: nothing goes to storage or the URL.
export function DonorOptIn({ onJoined }: { onJoined: (d: Donor) => void }) {
  const { t, locale } = useI18n();
  const { session: manager } = useProfiles();
  const session = useSession();
  const [today] = useState(todayIst);
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState(false);
  const [group, setGroup] = useState<BloodGroup | "">("");
  const [district, setDistrict] = useState<DistrictCode | "">("");
  const [sex, setSex] = useState<Sex | "">("");
  const [donated, setDonated] = useState<"" | "no" | "yes">("");
  const [last, setLast] = useState("");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [quietStart, setQuietStart] = useState("");
  const [quietEnd, setQuietEnd] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const root = useRef<HTMLElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) root.current?.querySelector<HTMLElement>("[data-question]")?.focus();
    moved.current = true;
  }, [step]);

  const id = STEPS[step];
  const quietOk = (quietStart === "") === (quietEnd === "");
  const valid: Record<StepId, boolean> = {
    notice: consent,
    group: group !== "",
    district: district !== "",
    sex: sex !== "",
    history: donated === "no" || (donated === "yes" && last !== "" && last <= today),
    channels: channels.length > 0 && quietOk,
    review: consent && group !== "" && district !== "" && sex !== "",
  };
  const districtName = KERALA_DISTRICTS.find((d) => d.code === district)?.name ?? "";
  const toggle = (c: Channel) => setChannels((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : CHANNELS.filter((x) => x === c || cs.includes(x))));

  function save() {
    if (!group || !district || !sex) return;
    const draft: DonorDraft = {
      bloodGroup: group,
      district,
      sexAtBirth: sex,
      lastDonationDate: donated === "yes" ? last : null,
      available: true,
      channels,
      quietStart: quietStart || null,
      quietEnd: quietEnd || null,
    };
    const s = session;
    setBusy(true);
    setError(null);
    void saveDonor(draft, consent, locale, s.signal).then((r) => {
      if (!manager.isCurrent(s)) return;
      setBusy(false);
      if (r.ok) onJoined(r.value);
      else setError(donorErrorKey(r.code));
    });
  }

  const sexLabel: Record<Sex, MessageKey> = { male: "donor.sex.male", female: "donor.sex.female", other: "donor.sex.other" };
  const rows: [MessageKey, string][] = [
    ["donor.review.group", group],
    ["donor.review.district", districtName],
    ["donor.review.sex", sex ? t(sexLabel[sex]) : ""],
    ["donor.review.last", donated === "yes" && last ? formatDate(last, locale, "UTC") : t("donor.review.none")],
    ["donor.review.channels", channels.map((c) => t(`donor.channel.${c}`)).join(", ")],
    ...(quietStart ? ([["donor.review.quiet", `${quietStart} - ${quietEnd}`]] as [MessageKey, string][]) : []),
  ];

  return (
    <section className="card glass" aria-label={t("donor.join.title")} ref={root}>
      <div
        className={bloodStyles.progress}
        role="progressbar"
        aria-label={t("donor.progress", { at: step + 1, of: STEPS.length })}
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={step + 1}
      >
        <span style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <h3 className={bloodStyles.question} id="donor-q" tabIndex={-1} data-question>
        {t(QUESTION[id])}
      </h3>

      {id === "notice" && (
        <>
          <ul className={styles.notice}>
            <li>{t("donor.notice.stored")}</li>
            <li>{t("donor.notice.contact")}</li>
            <li>{t("donor.notice.never")}</li>
            <li>{t("donor.notice.leave")}</li>
            <li>{t("donor.notice.centre")}</li>
          </ul>
          <div className="field">
            <label className={`choice ${bloodStyles.big}`}>
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>{t("donor.consent")}</span>
            </label>
          </div>
        </>
      )}

      {id === "group" && (
        <fieldset className="field" aria-labelledby="donor-q">
          <div className={bloodStyles.pills}>
            {BLOOD_GROUPS.map((g) => (
              <label key={g} className={bloodStyles.pill}>
                <input type="radio" name="group" value={g} checked={group === g} onChange={() => setGroup(g)} />
                <span>{g}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {id === "district" && (
        <select className="select" aria-labelledby="donor-q" value={district} onChange={(e) => setDistrict(e.target.value as DistrictCode | "")}>
          <option value="">{t("donor.choose")}</option>
          {KERALA_DISTRICTS.map((d) => (
            <option key={d.code} value={d.code}>
              {d.name}
            </option>
          ))}
        </select>
      )}

      {id === "sex" && (
        <Radios
          name="sex"
          value={sex}
          options={[
            ["male", t("donor.sex.male")],
            ["female", t("donor.sex.female")],
            ["other", t("donor.sex.other")],
          ]}
          onChange={setSex}
        />
      )}

      {id === "history" && (
        <>
          <Radios
            name="donated"
            value={donated}
            options={[
              ["no", t("donor.donated.no")],
              ["yes", t("donor.donated.yes")],
            ]}
            onChange={(v) => {
              setDonated(v);
              if (v === "no") setLast("");
            }}
          />
          {donated === "yes" && (
            <label className={`field ${styles.dateField}`}>
              <span className="field-label">{t("donor.q.last")}</span>
              <input className="input" type="date" max={today} value={last} onChange={(e) => setLast(e.target.value)} />
            </label>
          )}
        </>
      )}

      {id === "channels" && (
        <>
          <fieldset className={`field ${bloodStyles.choices}`} aria-labelledby="donor-q">
            {CHANNELS.map((c) => (
              <label key={c} className={`choice ${bloodStyles.big}`}>
                <input type="checkbox" checked={channels.includes(c)} onChange={() => toggle(c)} />
                <span>{t(`donor.channel.${c}`)}</span>
              </label>
            ))}
          </fieldset>
          <p className="hint">{t("donor.channel.inApp")}</p>
          <details className={bloodStyles.more}>
            <summary>{t("donor.channel.more")}</summary>
            <p>{t("donor.channel.note")}</p>
          </details>
          <details className={bloodStyles.more} open={quietStart !== "" || quietEnd !== ""}>
            <summary>{t("donor.quiet.toggle")}</summary>
            <div className={styles.times}>
              <label className="field">
                <span className="field-label">{t("donor.quiet.from")}</span>
                <input className="input" type="time" value={quietStart} onChange={(e) => setQuietStart(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">{t("donor.quiet.to")}</span>
                <input className="input" type="time" value={quietEnd} onChange={(e) => setQuietEnd(e.target.value)} />
              </label>
            </div>
          </details>
        </>
      )}

      {id === "review" && (
        <dl className={styles.review}>
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <p className={error ? "notice" : undefined} role="status" aria-live="polite">
        {error ? t(error) : ""}
      </p>
      <div className={styles.nav}>
        {step > 0 && (
          <button type="button" className="button" disabled={busy} onClick={() => setStep(step - 1)}>
            {t("donor.back")}
          </button>
        )}
        {id === "review" ? (
          <button type="button" className="button button-primary" disabled={!valid.review || busy} onClick={save}>
            {t("donor.join.save")}
          </button>
        ) : (
          <button type="button" className="button button-primary" disabled={!valid[id]} onClick={() => setStep(step + 1)}>
            {t("donor.next")}
          </button>
        )}
      </div>
    </section>
  );
}

// Withdraw: preview of what is erased, then a second press that names the action. Cancel sends nothing.
export function WithdrawDonor({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const { session: manager } = useProfiles();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useReturnFocus(open, startRef);
  useEffect(() => {
    if (open) cancelRef.current?.focus();
  }, [open]);

  function confirm() {
    const s = session;
    setBusy(true);
    setError(null);
    void withdrawDonor(s.signal).then((r) => {
      if (!manager.isCurrent(s)) return;
      setBusy(false);
      if (r.ok) onDone();
      else setError(donorErrorKey(r.code));
    });
  }

  return (
    <div className={styles.withdraw}>
      {open ? (
        <div role="group" aria-labelledby="donor-withdraw-h">
          <p id="donor-withdraw-h">
            <strong>{t("donor.withdraw.erases")}</strong> {t("donor.withdraw.final")}
          </p>
          <div className={styles.nav}>
            <button ref={cancelRef} type="button" className="button" disabled={busy} onClick={() => setOpen(false)}>
              {t("donor.cancel")}
            </button>
            <button type="button" className="button button-danger" disabled={busy} onClick={confirm}>
              {t("donor.withdraw.confirm")}
            </button>
          </div>
        </div>
      ) : (
        <button ref={startRef} type="button" className="button button-ghost" onClick={() => setOpen(true)}>
          {t("donor.withdraw.start")}
        </button>
      )}
      <p className={error ? "notice" : undefined} role="status" aria-live="polite">
        {error ? t(error) : ""}
      </p>
    </div>
  );
}
