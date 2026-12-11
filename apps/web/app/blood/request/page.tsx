"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import { SignIn } from "@/components/account/SignIn";
import { RequestForm } from "@/components/blood/RequestForm";
import { RequestStatus } from "@/components/blood/RequestStatus";
import { BloodRequestLayout, RequestDetails, RequestError } from "@/components/blood/RequestUI";
import styles from "@/components/blood/request.module.css";
import { LoadingState } from "@/components/ui/StateView";
import { listMyRequests, type BloodError, type RequestSummary } from "@/lib/account/blood";
import { fetchMe, type AccountUser } from "@/lib/account/client";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";

function RequestList({ account }: { account: AccountUser }) {
  const session = useSession();
  const t = useT();
  const router = useRouter();
  const [items, setItems] = useState<RequestSummary[] | null>(null);
  const [error, setError] = useState<BloodError | null>(null);
  const [creating, setCreating] = useState(false);
  const [person, setPerson] = useState(account);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const ctl = new AbortController();
    const signal = AbortSignal.any([ctl.signal, session.signal]);
    void listMyRequests(signal).then((result) => {
      if (signal.aborted) return;
      if (result.ok) {
        setItems(result.value.requests);
        if (result.value.requests.length === 0) setCreating(true);
      } else setError(result.code);
    });
    void fetchMe(signal).then((result) => { if (result.ok && !signal.aborted) setPerson(result.data); });
    return () => ctl.abort();
  }, [revision, session]);

  return (
    <>
      {creating && <RequestForm account={person} onCreated={(request) => router.push(`/blood/request?id=${encodeURIComponent(request.id)}`)} />}
      <section className={`card glass ${styles.card}`}>
        <h2>{t("bloodRequest.mine")}</h2>
        {!creating && (
          <div className="actions">
            <button type="button" className="button button-primary" onClick={() => setCreating(true)}>
              <Plus size={18} aria-hidden="true" /> {t("bloodRequest.new")}
            </button>
          </div>
        )}
        {error && <>
          <RequestError code={error} />
          <button type="button" className="button" onClick={() => { setError(null); setRevision((n) => n + 1); }}>{t("bloodRequest.retry")}</button>
        </>}
        {!items && !error && <LoadingState />}
        {items?.length === 0 && <p className="muted">{t("bloodRequest.none")}</p>}
        {items?.map((row) => (
          <article className={`card ${styles.card}`} key={row.id}>
            <strong className={styles.state} data-open={row.status === "open"}>{t(`bloodRequest.status.${row.status}`)}</strong>
            <RequestDetails request={row} />
            <div className="actions">
              <Link className="button" href={`/blood/request?id=${encodeURIComponent(row.id)}`}>{t("bloodRequest.track")}</Link>
            </div>
          </article>
        ))}
      </section>
    </>
  );
}

function RequestPage() {
  const session = useSession();
  const { user, status } = useAccount();
  const id = useSearchParams().get("id");
  let body = <LoadingState />;
  if (status === "signed_out") body = <section className="card glass"><SignIn /></section>;
  if (status === "signed_in" && user) body = id
    ? <RequestStatus key={`${session.id}:${user.id}:${id}`} id={id} />
    : <RequestList key={`${session.id}:${user.id}`} account={user} />;
  return <BloodRequestLayout detail={Boolean(id)}>{body}</BloodRequestLayout>;
}

export default function Page() {
  return <Suspense fallback={<LoadingState />}><RequestPage /></Suspense>;
}
