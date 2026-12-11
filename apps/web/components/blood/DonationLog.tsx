"use client";

import { useState } from "react";
import { type Donor, type DonorResult, getDonor, logDonation, removeDonation } from "@/lib/account/donor";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/i18n/t";
import { useProfiles, useSession } from "../ProfileProvider";
import { donorErrorKey, todayIst } from "./DonorOptIn";
import styles from "./donor.module.css";

// Self-reported entries. The server list and counts are the only copy; after each change the donor is read again.
export function DonationLog({ donor, onChange }: { donor: Donor; onChange: (d: Donor) => void }) {
  const { t, locale } = useI18n();
  const { session: manager } = useProfiles();
  const session = useSession();
  const [today] = useState(todayIst);
  const [date, setDate] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ key: MessageKey; error: boolean } | null>(null);

  const run = async (work: (signal: AbortSignal) => Promise<DonorResult<unknown>>, done: MessageKey, after: () => void) => {
    const s = session;
    setBusy(true);
    setMsg(null);
    const first = await work(s.signal);
    const next = first.ok ? await getDonor(s.signal) : first;
    if (!manager.isCurrent(s)) return;
    setBusy(false);
    if (!next.ok) return setMsg({ key: donorErrorKey(next.code), error: true });
    onChange(next.value as Donor);
    setMsg({ key: done, error: false });
    after();
  };

  const entries = [...donor.donations].sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <section className="card glass" aria-labelledby="donor-log-h">
      <h3 className="section-heading" id="donor-log-h">
        {t("donor.log.title")}
      </h3>
      <div className={styles.addRow}>
        <label className="field">
          <span className="field-label">{t("donor.log.date")}</span>
          <input className="input" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button
          type="button"
          className="button button-primary"
          disabled={busy || date === "" || date > today}
          onClick={() => void run((sig) => logDonation(date, sig), "donor.log.added", () => setDate(""))}
        >
          {t("donor.log.add")}
        </button>
      </div>
      <p className={msg?.error ? "notice" : "hint"} role="status" aria-live="polite">
        {msg ? t(msg.key) : ""}
      </p>
      {entries.length === 0 ? (
        <p className="empty">{t("donor.log.empty")}</p>
      ) : (
        <ul className={styles.entries}>
          {entries.map((e) => (
            <li key={e.id}>
              <span>{t("donor.log.entry", { date: formatDate(e.date, locale, "UTC") })}</span>
              {asking === e.id ? (
                <span className={styles.nav} role="group" aria-label={t("donor.log.removeAsk")}>
                  <button type="button" className="button" disabled={busy} onClick={() => setAsking(null)}>
                    {t("donor.cancel")}
                  </button>
                  <button type="button" className="button button-danger" disabled={busy} onClick={() => void run((sig) => removeDonation(e.id, sig), "donor.log.removed", () => setAsking(null))}>
                    {t("donor.log.removeYes")}
                  </button>
                </span>
              ) : (
                <button type="button" className="button button-ghost" disabled={busy} onClick={() => setAsking(e.id)}>
                  {t("donor.log.remove")}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
