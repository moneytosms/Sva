"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DonationLog } from "@/components/blood/DonationLog";
import { DonorOptIn, WithdrawDonor, donorErrorKey } from "@/components/blood/DonorOptIn";
import { Recognition } from "@/components/blood/Recognition";
import styles from "@/components/blood/donor.module.css";
import { SignIn } from "@/components/account/SignIn";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { LoadingState } from "@/components/ui/StateView";
import { type Donor, getDonor } from "@/lib/account/donor";
import { useAccount } from "@/lib/account/useAccount";
import { KERALA_DISTRICTS } from "@/lib/blood/constants";
import { useI18n } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/i18n/t";

type State = { phase: "loading" } | { phase: "none"; left: boolean } | { phase: "donor"; donor: Donor } | { phase: "error"; key: MessageKey };

// Keyed by the session id so nothing read for one profile is shown after a switch.
function DonorHome({ name }: { name: string | null | undefined }) {
  const { t, locale } = useI18n();
  const { session: manager } = useProfiles();
  const session = useSession();
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    void getDonor(session.signal).then((r) => {
      if (!manager.isCurrent(session)) return;
      if (r.ok) setState({ phase: "donor", donor: r.value });
      else setState(r.code === "NOT_FOUND" ? { phase: "none", left: false } : { phase: "error", key: donorErrorKey(r.code) });
    });
  }, [manager, session, attempt]);

  if (state.phase === "loading") return <LoadingState />;
  if (state.phase === "error") {
    return (
      <div className="card glass">
        <p className="notice" role="alert">
          {t(state.key)}
        </p>
        <div className="actions">
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              setState({ phase: "loading" });
              setAttempt(attempt + 1);
            }}
          >
            {t("donor.retry")}
          </button>
        </div>
      </div>
    );
  }
  if (state.phase === "none") {
    return (
      <>
        <p className={state.left ? "notice" : undefined} role="status" aria-live="polite">
          {state.left ? t("donor.withdraw.done") : ""}
        </p>
        <DonorOptIn onJoined={(donor) => setState({ phase: "donor", donor })} />
      </>
    );
  }

  const { donor } = state;
  const district = KERALA_DISTRICTS.find((d) => d.code === donor.profile.district)?.name ?? "";
  return (
    <>
      <section className="card glass" aria-labelledby="donor-home-h">
        <h3 className="section-heading" id="donor-home-h">
          {t("donor.home.title")}
        </h3>
        <p className={styles.group}>
          <span>{donor.profile.bloodGroup}</span> {district}
        </p>
        {donor.nextEligibleDate && <p className={styles.next}>{t("donor.home.next", { date: formatDate(donor.nextEligibleDate, locale, "UTC") })}</p>}
        <details className={styles.more}>
          <summary>{t("donor.home.basis")}</summary>
          <p>{t("donor.home.basisBody")}</p>
        </details>
        <div className="actions">
          <Link className="button" href="/blood">
            {t("donor.home.check")}
          </Link>
        </div>
      </section>
      <DonationLog donor={donor} onChange={(d) => setState({ phase: "donor", donor: d })} />
      <Recognition donor={donor} name={name} />
      <WithdrawDonor onDone={() => setState({ phase: "none", left: true })} />
    </>
  );
}

export default function DonorPage() {
  const { t } = useI18n();
  const account = useAccount();
  const session = useSession();
  let body = <LoadingState />;
  // Signed-out visitors see only the sign-in prompt; nothing is requested from /api/v1.
  if (account.status === "signed_out") {
    body = (
      <div className="card glass">
        <SignIn />
      </div>
    );
  } else if (account.status === "signed_in") body = <DonorHome key={session.id} name={account.user?.name} />;
  return (
    <>
      <PageHeader title={t("donor.title")} />
      <div className="stack">{body}</div>
    </>
  );
}
