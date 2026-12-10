"use client";

import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { Payer, StoredBill } from "@/lib/db/bills";
import { MAX_FACILITY_CHARS, type StoredDocument } from "@/lib/db/documents";
import { proposeBillFields } from "@/lib/documents/billExtract";
import { useT } from "@/lib/i18n/context";
import { isLocalDate, localDateIn } from "@/lib/plan/dates";
import { type Session, StaleSessionError } from "@/lib/session/session";

import styles from "./documents.module.css";

type Draft = { amount: string; billDate: string; facility: string; payer: Payer | ""; ocrProposed: boolean };

function draftFrom(doc: StoredDocument): Draft {
  const proposal = proposeBillFields(doc);
  return {
    amount: proposal.amount?.toString() ?? "",
    billDate: proposal.billDate ?? "",
    facility: proposal.facility ?? "",
    payer: "",
    ocrProposed: doc.ocr !== null && (
      proposal.amount !== null
      || (doc.docDate === null && proposal.billDate !== null)
      || (doc.facility === null && proposal.facility !== null)
    ),
  };
}

export function BillFields({ doc, session, onConfirmed }: {
  doc: StoredDocument;
  session: Session;
  onConfirmed: () => void;
}) {
  const t = useT();
  const { bills, active, session: manager } = useProfiles();
  const [draft, setDraft] = useState(() => draftFrom(doc));
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "saved" | "error" | "loadError">("loading");

  useEffect(() => {
    if (!bills || !session.profileId) return;
    let live = true;
    void manager.guard(session, bills.getByDocument(session.profileId, doc.id)).then(
      (row) => {
        if (!live) return;
        if (row?.confirmed) {
          setDraft({
            amount: String(row.amount), billDate: row.billDate, facility: row.facility, payer: row.payer,
            ocrProposed: row.ocrProposed,
          });
          setStatus("saved");
        } else {
          setDraft(draftFrom(doc));
          setStatus("ready");
        }
      },
      (error: unknown) => {
        if (live && !(error instanceof StaleSessionError)) setStatus("loadError");
      },
    );
    return () => { live = false; };
  }, [bills, doc, manager, session]);

  if (!active || !bills) return null;

  const today = localDateIn(new Date(), active.timezone);
  const amount = Number(draft.amount);
  const facility = draft.facility.trim();
  const locked = status === "loading" || status === "saving" || status === "loadError";
  const valid = StoredBill.shape.amount.safeParse(amount).success
    && isLocalDate(draft.billDate) && draft.billDate <= today
    && facility.length > 0 && facility.length <= MAX_FACILITY_CHARS && draft.payer !== "";

  function update(patch: Partial<Draft>) {
    setDraft((previous) => ({ ...previous, ...patch }));
    if (status === "saved" || status === "error") setStatus("ready");
  }

  async function save() {
    const payer = draft.payer;
    if (!bills || !valid || !payer || locked) return;
    setStatus("saving");
    try {
      await manager.commit(session, (profileId) => bills.confirm(profileId, {
        documentId: doc.id, amount, billDate: draft.billDate, facility, payer, ocrProposed: draft.ocrProposed,
      }));
      setStatus("saved");
      onConfirmed();
    } catch (error) {
      if (!(error instanceof StaleSessionError)) setStatus("error");
    }
  }

  return (
    <section aria-labelledby="bill-fields-title" className={styles.reviewPanel}>
      <h2 id="bill-fields-title">{t("bills.title")}</h2>
      {draft.ocrProposed && status !== "saved" && <p className="hint">{t("bills.suggested")}</p>}
      <fieldset disabled={locked} className={`field ${styles.billForm}`} aria-labelledby="bill-fields-title">
        <div className={styles.billField}>
          <label className="field-label" htmlFor="bill-amount">{t("bills.amount")}</label>
          <input
            className="input"
            id="bill-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={draft.amount}
            onChange={(event) => update({ amount: event.target.value })}
          />
        </div>
        <div className={styles.billField}>
          <label className="field-label" htmlFor="bill-date">{t("bills.date")}</label>
          <input
            className="input"
            id="bill-date"
            type="date"
            max={today}
            value={draft.billDate}
            onChange={(event) => update({ billDate: event.target.value })}
          />
        </div>
        <div className={styles.billField}>
          <label className="field-label" htmlFor="bill-facility">{t("bills.facility")}</label>
          <input
            className="input"
            id="bill-facility"
            maxLength={MAX_FACILITY_CHARS}
            value={draft.facility}
            onChange={(event) => update({ facility: event.target.value })}
          />
        </div>
        <fieldset className={`field ${styles.payerGroup}`}>
          <legend>{t("bills.payer")}</legend>
          {Payer.options.map((payer) => (
            <label className="choice" key={payer}>
              <input
                type="radio"
                name="bill-payer"
                value={payer}
                checked={draft.payer === payer}
                onChange={() => update({ payer })}
              />
              {t(`bills.${payer}`)}
            </label>
          ))}
        </fieldset>
      </fieldset>
      <button type="button" className={`button button-primary ${styles.reviewAction}`} disabled={!valid || locked || status === "saved"} onClick={() => void save()}>
        {t("bills.confirm")}
      </button>
      {status === "saved" && <p role="status">{t("bills.confirmed")}</p>}
      {(status === "error" || status === "loadError") && (
        <p role="alert">{t(status === "error" ? "bills.error" : "bills.loadError")}</p>
      )}
    </section>
  );
}
