"use client";

import { TelegramLinkStatusResponse, TelegramLinkTokenResponse } from "@sva/contracts";
import { useEffect, useState } from "react";
import { CircleCheck, RefreshCw, Unlink } from "lucide-react";
import { z } from "zod";
import { TelegramIcon } from "@/components/ui/TelegramIcon";
import { accountFetch } from "@/lib/account/client";
import { useAccount } from "@/lib/account/useAccount";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { formatDate } from "@/lib/i18n/t";

export type TelegramView = "loading" | "signedOut" | "notConfigured" | "unlinked" | "linked" | "failed";

export type TelegramViewProps = {
  view: TelegramView;
  linkedAt: string | null;
  deepLink: string | null;
  busy: boolean;
  notice: MessageKey | null;
  onConnect: () => void;
  onCheck: () => void;
  onDisconnect: () => void;
};

// Presentational, so every state can be rendered and reviewed without a server.
export function TelegramViewBody({ view, linkedAt, deepLink, busy, notice, onConnect, onCheck, onDisconnect }: TelegramViewProps) {
  const t = useT();

  return (
    <section aria-labelledby="telegram-heading">
      <h2 id="telegram-heading" className="section-heading" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <TelegramIcon size={22} />
        {t("telegram.heading")}
      </h2>

      {view === "loading" && <p className="hint">{t("telegram.loading")}</p>}
      {view === "signedOut" && <p className="hint">{t("telegram.signedOut")}</p>}
      {view === "notConfigured" && <p className="hint">{t("telegram.notConfigured")}</p>}
      {view === "failed" && <p className="hint">{t("telegram.failed")}</p>}

      {view === "linked" && (
        <>
          <p style={{ display: "flex", alignItems: "center", gap: 8, margin: "0 0 4px", fontWeight: 600 }}>
            <CircleCheck size={20} strokeWidth={1.75} aria-hidden="true" style={{ color: "var(--sva-ok)" }} />
            {t("telegram.linked")}
          </p>
          {linkedAt ? <p className="hint">{t("telegram.linkedOn", { date: formatDate(linkedAt, "en-IN") })}</p> : null}
          <div className="actions">
            <button type="button" className="button" disabled={busy} onClick={onDisconnect}>
              <Unlink size={18} strokeWidth={1.75} aria-hidden="true" />
              {busy ? t("telegram.disconnecting") : t("telegram.disconnect")}
            </button>
          </div>
        </>
      )}

      {view === "unlinked" && (
        <>
          <p className="hint">{t("telegram.explain")}</p>
          {deepLink ? (
            <>
              <p className="hint">{t("telegram.waiting")}</p>
              <div className="actions">
                <a className="button button-primary" href={deepLink} target="_blank" rel="noopener noreferrer">
                  <TelegramIcon />
                  {t("telegram.open")}
                </a>
                <button type="button" className="button" disabled={busy} onClick={onCheck}>
                  <RefreshCw size={18} strokeWidth={1.75} aria-hidden="true" />
                  {t("telegram.check")}
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="button button-primary" disabled={busy} onClick={onConnect}>
              <TelegramIcon />
              {busy ? t("telegram.preparing") : t("telegram.connect")}
            </button>
          )}
        </>
      )}

      <p className="hint" role="status" aria-live="polite">
        {notice ? t(notice) : null}
      </p>
    </section>
  );
}

// Links an account to the Telegram bot once, then offers Disconnect (ADR 0010). Settings is a
// static page, so the link state is read from the server after sign-in.
export function TelegramSection() {
  const { status } = useAccount();
  const [view, setView] = useState<TelegramView>("loading");
  const [linkedAt, setLinkedAt] = useState<string | null>(null);
  const [deepLink, setDeepLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<MessageKey | null>(null);

  const visible: TelegramView = status === "signed_out" ? "signedOut" : status === "loading" ? "loading" : view;

  useEffect(() => {
    if (status !== "signed_in") return;
    const ctrl = new AbortController();
    void (async () => {
      const r = await accountFetch("/api/v1/telegram/link", TelegramLinkStatusResponse, { signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      if (r.ok) {
        setLinkedAt(r.data.linkedAt);
        setView(r.data.linked ? "linked" : "unlinked");
      } else if (r.code === "PROVIDER_UNAVAILABLE" || r.code === "NOT_FOUND") {
        setView("notConfigured");
      } else {
        setView("failed");
      }
    })();
    return () => ctrl.abort();
  }, [status]);

  const connect = () => {
    setBusy(true);
    setNotice(null);
    void (async () => {
      const r = await accountFetch("/api/v1/telegram/link-token", TelegramLinkTokenResponse, { method: "POST" });
      setBusy(false);
      if (r.ok) {
        // The link is single use and short lived; the plaintext token stays in this URL only.
        setDeepLink(r.data.deepLink);
        return;
      }
      if (r.code === "PROVIDER_UNAVAILABLE" || r.code === "NOT_FOUND") setView("notConfigured");
      else setView("failed");
    })();
  };

  const check = () => {
    setBusy(true);
    void (async () => {
      const r = await accountFetch("/api/v1/telegram/link", TelegramLinkStatusResponse);
      setBusy(false);
      if (!r.ok) return setView("failed");
      if (!r.data.linked) return;
      setLinkedAt(r.data.linkedAt);
      setDeepLink(null);
      setView("linked");
    })();
  };

  const disconnect = () => {
    setBusy(true);
    setNotice(null);
    void (async () => {
      const r = await accountFetch("/api/v1/telegram/link", z.unknown(), { method: "DELETE" });
      setBusy(false);
      if (!r.ok && r.status !== 401) return setView("failed");
      setLinkedAt(null);
      setDeepLink(null);
      setView("unlinked");
      setNotice("telegram.disconnected");
    })();
  };

  return (
    <TelegramViewBody
      view={visible}
      linkedAt={linkedAt}
      deepLink={deepLink}
      busy={busy}
      notice={notice}
      onConnect={connect}
      onCheck={check}
      onDisconnect={disconnect}
    />
  );
}
