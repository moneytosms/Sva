"use client";

import type { CareScope } from "@sva/contracts";
import { useEffect, useRef, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { Sheet } from "../ui/Sheet";
import { createInvite } from "@/lib/account/circle";
import { circleErrorKey, inviteLink, spokenCode } from "@/lib/circle/invite";
import { useLocale, useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatTime } from "@/lib/i18n/t";
import { StaleSessionError } from "@/lib/session/session";
import { DEFAULT_SCOPES, ScopeToggles } from "./ScopeToggles";
import { ShareMenu } from "../share/ShareMenu";
import styles from "./Circle.module.css";
import { QrSvg } from "./QrSvg";

type Invite = { code: string; expiresAt: string; link: string };

// The code lives only in this sheet's state. It is never written to storage, logs or the URL.
export function InviteSheet({ subjectId, timezone, onClose }: { subjectId: string; timezone: string; onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { session: manager } = useProfiles();
  const [scopes, setScopes] = useState<CareScope[]>(DEFAULT_SCOPES);
  const [relation, setRelation] = useState("");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  // The Create button unmounts once the code appears, so focus moves to Share.
  useEffect(() => {
    if (invite) resultRef.current?.querySelector<HTMLElement>("button")?.focus();
  }, [invite]);

  const create = () => {
    if (busy || scopes.length === 0) return;
    const ac = new AbortController();
    abortRef.current = ac;
    setBusy(true);
    setNotice(null);
    manager
      .guard(manager.current(), createInvite(subjectId, scopes, ac.signal, relation.trim() || undefined))
      .then((r) => {
        setBusy(false);
        if (r.ok) {
          setInvite({ code: r.value.shortCode, expiresAt: r.value.expiresAt, link: inviteLink(window.location.origin, r.value.shortCode) });
        } else {
          setNotice(circleErrorKey(r.code));
        }
      })
      .catch((e) => {
        // A dropped result leaves no code to show; re-enable the button so the owner can try again.
        setBusy(false);
        if (e instanceof StaleSessionError) return;
        setNotice("circle.error.generic");
      });
  };

  return (
    <Sheet title={t("circle.invite.title")} onClose={onClose}>
      {!invite ? (
        <>
          <p className={styles.step}>{t("circle.invite.step1")}</p>
          <ScopeToggles idPrefix="invite" value={scopes} onChange={setScopes} />
          <label className="field">
            <span className="field-label">{t("circle.invite.relation")}</span>
            <input
              className="input"
              value={relation}
              maxLength={40}
              placeholder={t("circle.invite.relationExample")}
              onChange={(e) => setRelation(e.target.value)}
            />
          </label>
          {scopes.length === 0 && <p className="hint">{t("circle.invite.scopesNeeded")}</p>}
          {notice && (
            <p className="notice" role="alert">
              {t(notice)}
            </p>
          )}
          <div className="actions">
            <button type="button" className="button button-primary" disabled={busy || scopes.length === 0} onClick={create}>
              {busy ? t("circle.saving") : t("circle.invite.create")}
            </button>
          </div>
        </>
      ) : (
        <div ref={resultRef} className={styles.result}>
          <p className={styles.step}>{t("circle.invite.step2")}</p>
          <div className={styles.codeRow}>
            <div>
              <p className="field-label">{t("circle.invite.codeLabel")}</p>
              <p role="img" aria-label={spokenCode(invite.code)} className={styles.code}>
                {invite.code}
              </p>
              <p className="hint">{t("circle.invite.expires", { time: formatTime(invite.expiresAt, locale, timezone) })}</p>
            </div>
            <QrSvg text={invite.link} label={t("circle.invite.qrLabel")} />
          </div>
          <ShareMenu url={invite.link} title={t("circle.invite.shareTitle")} message={`${t("circle.invite.shareTitle")}\n${invite.link}`} />
        </div>
      )}
    </Sheet>
  );
}
