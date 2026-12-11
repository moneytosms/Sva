"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { DELETION_STORES, DeletionRejected, type DeletionPreview, type DeletionScope, type DeletionStore } from "@/lib/db/deletion";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import type { TFunction } from "@/lib/i18n/t";
import { StaleSessionError } from "@/lib/session/session";
import { formatTime, sourceLabel } from "./consultation/labels";
import { LABEL_KEYS } from "./ExportProfile";
import { useProfiles, useSession } from "./ProfileProvider";

const STORE_LABELS: Record<DeletionStore, MessageKey> = { profiles: "settings.delete.store.profiles", meta: "settings.delete.store.meta", ...LABEL_KEYS };

const removedList = (p: DeletionPreview) =>
  DELETION_STORES.filter((s) => p.counts[s] > 0).map((s) => ({ store: s, label: STORE_LABELS[s], n: p.counts[s] }));

const summary = (p: DeletionPreview, t: TFunction) => {
  const rows = removedList(p).map((r) => `${t(r.label)}: ${r.n}`);
  return rows.length > 0 ? rows.join(", ") : t("settings.delete.noRecords");
};

const keptText = (p: DeletionPreview, t: TFunction) =>
  p.keptInstructions > 0 ? t("settings.delete.keptInstructions", { count: p.keptInstructions }) : t("settings.delete.noKept");

function title(p: DeletionPreview, t: TFunction): { confirm: string; question: string; done: string } {
  if (p.scope.kind === "reset")
    return {
      confirm: t("settings.delete.restore.confirm"),
      question: t("settings.delete.restore.question"),
      done: t("settings.delete.restore.done", { summary: summary(p, t) }),
    };
  const name = p.profileName ?? t("settings.delete.thisProfile");
  if (p.scope.kind === "profile")
    return {
      confirm: t("settings.delete.profile.confirm", { name }),
      question: t("settings.delete.profile.question", { name }),
      done: t("settings.delete.profile.done", { name, summary: summary(p, t) }),
    };
  const when = p.consultation ? formatTime(p.consultation.createdAt) : "";
  return {
    confirm: t("settings.delete.consultation.confirm"),
    question: t("settings.delete.consultation.question", { name, when }),
    done: t("settings.delete.consultation.done", { when, summary: summary(p, t), kept: keptText(p, t) }),
  };
}

function failure(e: unknown, t: TFunction): string | null {
  if (e instanceof StaleSessionError) return null;
  if (e instanceof DeletionRejected)
    return e.reason === "changed" ? t("settings.delete.error.changed") : t("settings.delete.error.notSelected");
  return t("settings.delete.error.generic");
}

// Opens a preview of exactly what a scope removes and what stays. The preview is
// tied to the session it was built in, so a profile switch closes it, and the
// confirmation runs through `confirmDelete` (session commit, one transaction).
export function DeleteAction({ scope, label }: { scope: DeletionScope; label: string }) {
  const { deletion, session, confirmDelete } = useProfiles();
  const s = useSession();
  const t = useT();
  const [preview, setPreview] = useState<{ sid: string; data: DeletionPreview } | null>(null);
  const [msg, setMsg] = useState<{ sid: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  useReturnFocus(preview?.sid === s.id, startRef);
  if (!deletion) return null;
  const open = preview && preview.sid === s.id ? preview.data : null;
  const note = msg && msg.sid === s.id ? msg.text : null;

  const start = () => {
    const cur = session.current();
    setBusy(true);
    setMsg(null);
    session.guard(cur, deletion.preview(scope)).then(
      (data) => {
        setBusy(false);
        setPreview({ sid: cur.id, data });
      },
      (e: unknown) => {
        setBusy(false);
        if (session.isCurrent(cur)) setMsg({ sid: cur.id, text: e instanceof DeletionRejected ? t("settings.delete.error.noLongerHere") : t("settings.delete.error.readFailed") });
      },
    );
  };

  const confirm = (data: DeletionPreview) => {
    const prepared = session.current();
    if (!preview || preview.sid !== prepared.id) return;
    setBusy(true);
    confirmDelete(prepared, data, title(data, t).done).then(
      () => setBusy(false),
      (e: unknown) => {
        setBusy(false);
        const text = failure(e, t);
        if (text) setMsg({ sid: session.current().id, text });
      },
    );
  };

  if (!open)
    return (
      <div className="delete-action">
        <div className="actions">
          <button ref={startRef} type="button" className="button" disabled={busy} onClick={start}>
            {label}
          </button>
        </div>
        {note && (
          <p className="notice" role="alert">
            {note}
          </p>
        )}
      </div>
    );

  const head = title(open, t);
  const removed = removedList(open);
  const who = open.scope.kind === "reset" ? t("settings.delete.everyProfile") : (open.profileName ?? t("settings.delete.thisProfile"));
  return (
    <div className="delete-preview" role="group" aria-label={head.question}>
      <p className="row-title">{head.question}</p>
      {open.consultation && (
        <p className="hint">
          {t("settings.delete.revision", {
            source: sourceLabel(open.consultation, t),
            revision: open.consultation.latestRevision,
            time: formatTime(open.consultation.createdAt),
          })}
        </p>
      )}
      <p className="hint">{t("settings.delete.removes")}</p>
      {removed.length > 0 ? (
        <ul className="rows">
          {removed.map((r) => (
            <li key={r.store} className="row">
              <span>
                {r.store === "candidates" && open.notes > 0
                  ? t("settings.delete.storeWithNotes", { label: t(r.label), count: open.notes })
                  : t(r.label)}
              </span>
              <span className="row-title">{r.n}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{t("settings.delete.nothingSaved")}</p>
      )}
      <p className="hint">{t("settings.delete.staysHeading")}</p>
      <ul className="delete-kept">
        {open.scope.kind === "consultation" && (
          <>
            <li>{keptText(open, t)}</li>
            {open.notes > 0 && <li>{t("settings.delete.notesRemoved")}</li>}
            <li>{t("settings.delete.otherConsultations")}</li>
          </>
        )}
        {open.scope.kind === "profile" && (
          <>
            <li>{open.otherProfiles.length > 0 ? t("settings.delete.otherProfilesChanged", { names: open.otherProfiles.join(", ") }) : t("settings.delete.noOtherProfiles")}</li>
            <li>{t("settings.delete.noneSelected")}</li>
          </>
        )}
        {open.scope.kind === "reset" && <li>{t("settings.delete.resetStays")}</li>}
      </ul>
      <p className="hint">{t("settings.delete.stopsNow", { who })}</p>
      <p className="notice">
        <strong>{t("settings.delete.irreversible")}</strong> <Link href="/settings/data#export-heading">{t("settings.delete.exportFirst")}</Link> {t("settings.delete.exportCopy")}
      </p>
      <div className="actions">
        <button type="button" className="button button-danger" disabled={busy} onClick={() => confirm(open)}>
          {head.confirm}
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => setPreview(null)}>
          {t("settings.delete.cancel")}
        </button>
      </div>
    </div>
  );
}

// What the last delete or reset removed, in the session it finished in.
export function DeletedNotice() {
  const { deleted } = useProfiles();
  const s = useSession();
  if (!deleted || deleted.sid !== s.id) return null;
  return (
    <p className="hint" role="status">
      {deleted.text}
    </p>
  );
}

export function DeleteAndReset() {
  const { status, profiles, active } = useProfiles();
  const t = useT();
  if (status !== "ready") return null;
  return (
    <div className="delete-group" aria-labelledby="delete-heading" role="group">
      <h3 id="delete-heading" className="section-heading">
        {t("settings.danger.heading")}
      </h3>
      <DeletedNotice />
      {active && (
        <DeleteAction
          key={`profile-${active.id}`}
          scope={{ kind: "profile", profileId: active.id }}
          label={t("settings.delete.profile.label")}
        />
      )}
      {profiles.length > 0 && (
        <DeleteAction
          key="reset"
          scope={{ kind: "reset" }}
          label={t("settings.delete.restore.confirm")}
        />
      )}
    </div>
  );
}
