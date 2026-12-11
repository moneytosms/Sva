"use client";

import { Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import { LoadingState } from "@/components/ui/StateView";
import { getRequest, respond, type BloodError, type RequestSummary } from "@/lib/account/blood";
import type { AccountUser } from "@/lib/account/client";
import { useT } from "@/lib/i18n/context";
import { ContactEditor, RequestDetails, RequestError } from "./RequestUI";
import styles from "./request.module.css";

export function RespondCard({ id, account }: { id: string; account: AccountUser }) {
  const session = useSession();
  const t = useT();
  const [card, setCard] = useState<RequestSummary | null>(null);
  const [contact, setContact] = useState(account);
  const [error, setError] = useState<BloodError | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const ctl = new AbortController();
    const signal = AbortSignal.any([ctl.signal, session.signal]);
    void getRequest(id, signal).then((result) => {
      if (signal.aborted) return;
      if (result.ok && result.value.myRole === "donor" && "myResponse" in result.value) setCard(result.value);
      else setError(result.ok ? "NOT_FOUND" : result.code);
    });
    return () => ctl.abort();
  }, [id, session]);

  async function choose(response: "accepted" | "declined") {
    if (pending || !card || card.status !== "open" || session.signal.aborted) return;
    setPending(true);
    setError(null);
    const result = await respond(card.id, response, session.signal);
    if (session.signal.aborted) return;
    setPending(false);
    if (result.ok) setCard(result.value);
    else {
      setError(result.code);
      if (result.code === "REQUEST_EXPIRED" || result.code === "NOT_FOUND") setCard(null);
    }
  }

  if (!card) return error ? <RequestError code={error} /> : <LoadingState />;
  if (card.status !== "open" || card.myResponse === "expired") return <RequestError code="NOT_FOUND" />;

  const accepted = card.myResponse === "accepted";
  const declined = card.myResponse === "declined";
  const canAccept = Boolean(contact.phone && contact.name);
  const revealed = accepted ? card.contact : null;

  return (
    <section className={`card glass ${styles.card}`}>
      <h2>{t("bloodRequest.reviewMatch")}</h2>
      <RequestDetails request={card} />
      <p className="notice">{t("bloodRequest.centre")}</p>
      {accepted && <p className={styles.state} data-open="true" role="status">
        {t(revealed ? "bloodRequest.thanksAccepted" : "bloodRequest.contacts.hint")}
      </p>}
      {declined && <p role="status">{t("bloodRequest.thanksDeclined")}</p>}
      {revealed && (
        <div className={styles.contact}>
          <div><h3>{t("bloodRequest.requesterContact")}</h3><strong>{revealed.name}</strong><br /><bdi>{revealed.phone}</bdi></div>
          <a className="button button-primary" href={`tel:${revealed.phone}`}>
            <Phone size={16} aria-hidden="true" /> {t("bloodRequest.call", { name: revealed.name })}
          </a>
        </div>
      )}
      {!accepted && !declined && (
        <>
          <p className="muted">{t("bloodRequest.contact.donorHint")}</p>
          {!canAccept && <ContactEditor user={contact} onSaved={setContact} />}
          <div className="actions">
            <button type="button" className="button button-primary" disabled={pending || !canAccept}
              onClick={() => void choose("accepted")}>{t("bloodRequest.accept")}</button>
            <button type="button" className="button" disabled={pending} onClick={() => void choose("declined")}>
              {t("bloodRequest.decline")}
            </button>
          </div>
        </>
      )}
      {error && <RequestError code={error} />}
    </section>
  );
}
