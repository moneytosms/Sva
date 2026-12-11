"use client";

import Link from "next/link";
import { ArrowLeft, Droplet } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useSession } from "@/components/ProfileProvider";
import { contactInput, saveBloodContact, type BloodError, type RequestDetail } from "@/lib/account/blood";
import type { AccountUser } from "@/lib/account/client";
import { useI18n } from "@/lib/i18n/context";
import { formatDateTime } from "@/lib/i18n/t";
import { NeverPay } from "./NeverPay";
import { Pointers } from "./Pointers";
import styles from "./request.module.css";

export function BloodRequestLayout({ donor = false, detail = false, children }: {
  donor?: boolean; detail?: boolean; children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className={styles.page}>
      <Link className={styles.back} href={detail ? (donor ? "/blood/respond" : "/blood/request") : "/blood"}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t(detail ? (donor ? "bloodRequest.nav.matches" : "bloodRequest.nav.requests") : "bloodRequest.nav.blood")}
      </Link>
      <header className={styles.hero}>
        <div>
          <h1>{t(donor ? "bloodRequest.respond.title" : "bloodRequest.request.title")}</h1>
          <p>{t(donor ? "bloodRequest.respond.intro" : "bloodRequest.request.intro")}</p>
        </div>
        <div className={styles.heroIcon} aria-hidden="true"><Droplet size={34} strokeWidth={1.5} /></div>
      </header>
      <NeverPay />
      <div className={styles.layout}>
        <div className={styles.main}>{children}</div>
        <aside className={styles.rail}><Pointers /></aside>
      </div>
    </div>
  );
}

type Facts = Pick<RequestDetail, "bloodGroup" | "component" | "units" | "hospital" | "district" | "neededBy">;

export function RequestDetails({ request }: { request: Facts }) {
  const { t, locale } = useI18n();
  return (
    <div className={styles.detail}>
      <div className={styles.detailLead}>
        <span className={styles.groupMark}>{request.bloodGroup}</span>
        <div>
          <h3>{t(`bloodCompose.component.${request.component}`)}</h3>
          <p className="muted">{t("bloodRequest.unitCount", { units: request.units })}</p>
        </div>
      </div>
      <dl className={styles.facts}>
        <div><dt>{t("bloodRequest.hospital")}</dt><dd>{request.hospital}</dd></div>
        <div><dt>{t("bloodRequest.district")}</dt><dd>{t(`bloodCompose.district.${request.district}`)}</dd></div>
        <div><dt>{t("bloodRequest.neededBy")}</dt><dd>{formatDateTime(request.neededBy, locale)}</dd></div>
      </dl>
    </div>
  );
}

export function RequestError({ code }: { code: BloodError }) {
  const { t } = useI18n();
  const key = code === "RATE_LIMITED" ? "bloodRequest.error.rate"
    : code === "CONFLICT" ? "bloodRequest.error.conflict"
      : code === "INVALID_TIME" ? "bloodRequest.timeHint"
        : code === "CONTACT_REQUIRED" ? "bloodRequest.contact.required"
          : code === "INVALID_INPUT" ? "bloodRequest.error.invalid"
            : code === "REQUEST_EXPIRED" || code === "NOT_FOUND" ? "bloodRequest.notAvailable"
              : "bloodRequest.error.generic";
  return <p role="alert" className="notice">{t(key)}</p>;
}

export function ContactEditor({ user, onSaved, onEditingChange }: {
  user: Pick<AccountUser, "name" | "phone">;
  onSaved: (user: AccountUser) => void;
  onEditingChange?: (editing: boolean) => void;
}) {
  const session = useSession();
  const { t } = useI18n();
  const [editing, setEditing] = useState(!user.name || !user.phone);
  const [name, setName] = useState(user.name ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<BloodError | null>(null);

  async function save() {
    if (busy || session.signal.aborted) return;
    setBusy(true);
    setError(null);
    const response = await saveBloodContact(name, phone, session.signal);
    if (session.signal.aborted) return;
    setBusy(false);
    if (response.ok) {
      setEditing(false);
      onEditingChange?.(false);
      setSaved(true);
      onSaved(response.value);
    } else setError(response.code);
  }

  return (
    <section className={styles.card}>
      <h3>{t("bloodRequest.contact.title")}</h3>
      <p className="muted">{t("bloodRequest.contact.hint")}</p>
      {editing ? (
        <>
          <div className={styles.fields}>
            <label className="field">{t("bloodRequest.contact.name")}
              <input type="text" autoComplete="off" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="field">{t("bloodRequest.contact.phone")}
              <input type="tel" autoComplete="off" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
          </div>
          <div className="actions">
            <button className="button" type="button" disabled={busy || !contactInput(name, phone).success} onClick={() => void save()}>
              {t("bloodRequest.contact.save")}
            </button>
            {user.name && user.phone && <button className="button" type="button" disabled={busy} onClick={() => {
              setName(user.name ?? "");
              setPhone(user.phone ?? "");
              setEditing(false);
              onEditingChange?.(false);
              setError(null);
            }}>
              {t("bloodRequest.cancel")}
            </button>}
          </div>
        </>
      ) : (
        <div className={styles.contact}>
          <div><strong>{user.name}</strong><br /><bdi>{user.phone}</bdi></div>
          <button className="button" type="button" onClick={() => { setEditing(true); onEditingChange?.(true); setSaved(false); }}>
            {t("bloodRequest.contact.edit")}
          </button>
        </div>
      )}
      {error && <RequestError code={error} />}
      {saved && <p role="status">{t("bloodRequest.contact.saved")}</p>}
    </section>
  );
}
