"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import { SignIn } from "@/components/account/SignIn";
import { RespondCard } from "@/components/blood/RespondCard";
import { BloodRequestLayout, RequestDetails, RequestError } from "@/components/blood/RequestUI";
import styles from "@/components/blood/request.module.css";
import { LoadingState } from "@/components/ui/StateView";
import { listDonorRequests, type BloodError, type RequestSummary } from "@/lib/account/blood";
import { fetchMe, type AccountUser } from "@/lib/account/client";
import { getDonor } from "@/lib/account/donor";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";

type Result = { kind: "loading" } | { kind: "not_donor" } | { kind: "rows"; rows: RequestSummary[] }
  | { kind: "detail"; account: AccountUser } | { kind: "failure"; code: BloodError };

function DonorRequests({ id, initial }: { id: string | null; initial: AccountUser }) {
  const session = useSession();
  const t = useT();
  const [state, setState] = useState<Result>({ kind: "loading" });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const ctl = new AbortController();
    const signal = AbortSignal.any([session.signal, ctl.signal]);
    async function load() {
      const donor = await getDonor(signal);
      if (signal.aborted) return;
      if (!donor.ok) {
        setState(donor.code === "NOT_FOUND" ? { kind: "not_donor" } : { kind: "failure", code: donor.code });
        return;
      }
      if (id) {
        const person = await fetchMe(signal);
        if (!signal.aborted) setState({ kind: "detail", account: person.ok ? person.data : initial });
      } else {
        const matches = await listDonorRequests(signal);
        if (!signal.aborted) setState(matches.ok ? { kind: "rows", rows: matches.value.requests } : { kind: "failure", code: matches.code });
      }
    }
    void load();
    return () => ctl.abort();
  }, [id, initial, revision, session]);

  if (state.kind === "loading") return <LoadingState />;
  if (state.kind === "not_donor") return (
    <section className={`card glass ${styles.card}`}>
      <h2>{t("bloodRequest.join")}</h2>
      <div className="actions"><Link href="/blood/donor" className="button button-primary">{t("bloodRequest.join")}</Link></div>
    </section>
  );
  if (state.kind === "failure") return (
    <section className={`card glass ${styles.card}`}>
      <RequestError code={state.code} />
      <button type="button" className="button" onClick={() => { setState({ kind: "loading" }); setRevision((n) => n + 1); }}>{t("bloodRequest.retry")}</button>
    </section>
  );
  if (state.kind === "detail" && id) return <RespondCard id={id} account={state.account} />;
  if (state.kind !== "rows") return <LoadingState />;
  return state.rows.length ? state.rows.map((row) => (
    <article className={`card glass ${styles.card}`} key={row.id}>
      <RequestDetails request={row} />
      <div className="actions">
        <Link href={`/blood/respond?id=${encodeURIComponent(row.id)}`} className="button button-primary">{t("bloodRequest.reviewMatch")}</Link>
      </div>
    </article>
  )) : <p className="card glass">{t("bloodRequest.noMatches")}</p>;
}

function RespondPage() {
  const session = useSession();
  const { status, user } = useAccount();
  const id = useSearchParams().get("id");
  let body = <LoadingState />;
  if (status === "signed_out") body = <section className="card glass"><SignIn /></section>;
  if (status === "signed_in" && user) body = <DonorRequests key={`${session.id}:${user.id}:${id ?? ""}`} id={id} initial={user} />;
  return <BloodRequestLayout donor detail={Boolean(id)}>{body}</BloodRequestLayout>;
}

export default function Page() {
  return <Suspense fallback={<LoadingState />}><RespondPage /></Suspense>;
}
