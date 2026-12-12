"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { LoadingState } from "@/components/ui/StateView";
import { type CircleResult, eraseSubject, listLinks, registerSubject, revokeLink, updateLinkScopes } from "@/lib/account/circle";
import { useAccount } from "@/lib/account/useAccount";
import { loadGuarded } from "@/lib/session/load";
import { circleErrorKey } from "@/lib/circle/invite";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { StaleSessionError } from "@/lib/session/session";
import styles from "./Circle.module.css";
import { AddDependantSheet } from "./AddDependantSheet";
import { InviteSheet } from "./InviteSheet";
import { LinkList } from "./LinkList";

type Listing = Awaited<ReturnType<typeof listLinks>>;
type Loaded = { profileId: string; result: Listing };
type Notice = { key: MessageKey; params?: Record<string, string>; error?: boolean };

export function CircleHeader() {
  const t = useT();
  return <PageHeader title={t("circle.title")} />;
}

// Keyed by the active profile so consent, confirmation, notice and invite state never carry over to another profile.
export function CircleScreen() {
  const { active } = useProfiles();
  return <CircleBody key={active?.id ?? ""} />;
}

function CircleBody() {
  const t = useT();
  const account = useAccount();
  const { active, owner, session: manager, sharing } = useProfiles();
  const activeId = active?.id ?? null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [consent, setConsent] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [inviteFor, setInviteFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Nothing is fetched until the account is signed in, so signed-out visitors never reach /api/v1.
  const signedIn = account.status === "signed_in";
  useEffect(() => {
    if (!signedIn || !activeId) return;
    const ac = new AbortController();
    let live = true;
    loadGuarded(manager, () => listLinks(activeId, ac.signal), { signal: ac.signal })
      .then((result) => {
        if (live) setLoaded({ profileId: activeId, result });
      })
      // listLinks reports failures as results, so a rejection is a dropped read (a profile switch, or
      // repeated cancels). Show the load error with Retry rather than loading forever.
      .catch(() => {
        if (live) setLoaded({ profileId: activeId, result: { ok: false, code: "ABORTED", retryable: true } });
      });
    return () => {
      live = false;
      ac.abort();
    };
  }, [signedIn, activeId, manager, reloadKey]);

  // A result from a previous profile is never shown for the current one.
  const current = loaded && activeId && loaded.profileId === activeId ? loaded.result : null;

  function perform<T>(work: (signal: AbortSignal) => Promise<CircleResult<T>>, onOk: (value: T) => void) {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setBusy(true);
    setNotice(null);
    manager
      .guard(manager.current(), work(ac.signal))
      .then((r) => {
        if (ac.signal.aborted) return;
        setBusy(false);
        if (r.ok) {
          onOk(r.value);
          setReloadKey((k) => k + 1);
        } else {
          setNotice({ key: circleErrorKey(r.code), error: true });
        }
      })
      .catch((e) => {
        if (ac.signal.aborted) return;
        setBusy(false);
        // A dropped result may still have reached the server (registering, inviting), so re-read it.
        if (e instanceof StaleSessionError) setReloadKey((k) => k + 1);
        else setNotice({ key: "circle.error.generic", error: true });
      });
  }

  // A newly registered or erased link has no published summary yet, so the next sync must send one.
  function resetSharing(profileId: string) {
    if (!sharing) return;
    manager.guard(manager.current(), sharing.resetPublish(profileId, profileId)).catch(() => undefined);
  }

  const nameOf = (linkId: string) => (current?.ok ? current.value.find((l) => l.id === linkId)?.granteeName : null) ?? t("circle.links.unnamed");

  let body: ReactNode = <LoadingState />;
  if (account.status === "signed_out") {
    body = (
      <div className="card glass">
        <p>{t("circle.signedOut.body")}</p>
        <div className="actions">
          <Link className="button button-primary" href="/account">
            {t("circle.signedOut.action")}
          </Link>
        </div>
      </div>
    );
  } else if (active && current && current.ok) {
    body = (
      <>
        <div className={styles.head}>
          <button type="button" className="button button-primary" disabled={busy} onClick={() => setInviteFor(active.id)}>
            {t("circle.inviteButton")}
          </button>
          <Link className="button button-ghost" href="/circle/sharing">
            {t("circle.seeWhatSees")}
          </Link>
        </div>
        <LinkList
          links={current.value}
          timezone={active.timezone}
          busy={busy}
          onSave={(linkId, scopes) => perform((signal) => updateLinkScopes(linkId, scopes, signal), () => setNotice({ key: "circle.links.updated", params: { name: nameOf(linkId) } }))}
          onRemove={(linkId) => {
            const name = nameOf(linkId);
            perform((signal) => revokeLink(linkId, signal), () => setNotice({ key: "circle.links.removedDone", params: { name } }));
          }}
        />
        <section className={styles.danger} aria-labelledby="circle-stop-heading">
          <h2 id="circle-stop-heading" className="section-heading">
            {t("circle.stop.heading")}
          </h2>
          {confirmStop ? (
            <>
              <p className="hint">{t("circle.stop.body")}</p>
              <div className="actions">
                <button
                  type="button"
                  className="button button-danger"
                  disabled={busy}
                  onClick={() =>
                    perform(
                      (signal) => eraseSubject(active.id, signal),
                      () => {
                        setConfirmStop(false);
                        setNotice({ key: "circle.stop.done" });
                        resetSharing(active.id);
                      },
                    )
                  }
                >
                  {t("circle.stop.confirm")}
                </button>
                <button type="button" className="button button-ghost" onClick={() => setConfirmStop(false)}>
                  {t("circle.cancel")}
                </button>
              </div>
            </>
          ) : (
            <div className="actions">
              <button type="button" className="button button-danger" disabled={busy} onClick={() => setConfirmStop(true)}>
                {t("circle.stop.button")}
              </button>
            </div>
          )}
        </section>
        {inviteFor === active.id && <InviteSheet subjectId={active.id} timezone={active.timezone} onClose={() => setInviteFor(null)} />}
      </>
    );
  } else if (active && current && !current.ok && current.code === "NOT_FOUND") {
    body = (
      <>
        <div className="card glass">
          <h2 className="section-heading">{t("circle.steps.heading")}</h2>
          <ol className={styles.steps}>
            <li>{t("circle.steps.one")}</li>
            <li>{t("circle.steps.two")}</li>
            <li>{t("circle.steps.three")}</li>
          </ol>
        </div>
        <div className="card glass">
          <label className="choice">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>{t("circle.consent.label")}</span>
          </label>
          <div className="actions">
            <button
              type="button"
              className="button button-primary"
              disabled={busy || !consent}
              onClick={() => perform((signal) => registerSubject({ id: active.id, displayName: active.displayName, relation: active.id === owner?.id ? undefined : active.relation }, signal), () => {
                setConsent(false);
                resetSharing(active.id);
              })}
            >
              {busy ? t("circle.saving") : t("circle.start")}
            </button>
          </div>
        </div>
      </>
    );
  } else if (current && !current.ok) {
    body = (
      <>
        <p className="notice" role="alert">
          {t("circle.error.load")}
        </p>
        <div className="actions">
          <button type="button" className="button button-ghost" onClick={() => setReloadKey((k) => k + 1)}>
            {t("circle.retry")}
          </button>
        </div>
      </>
    );
  }

  return (
    <div className={styles.stack}>
      {notice && (
        <p className={notice.error ? "notice" : "hint"} role={notice.error ? "alert" : "status"} aria-live="polite">
          {t(notice.key, notice.params)}
        </p>
      )}
      {body}
      <div className="actions">
        {signedIn && (
          <button type="button" className="button button-glass" onClick={() => setAdding(true)}>
            {t("circle.add.button")}
          </button>
        )}
        <Link className="button button-ghost" href="/join">
          {t("circle.joinLink")}
        </Link>
      </div>
      {adding && <AddDependantSheet onClose={() => setAdding(false)} />}
    </div>
  );
}
