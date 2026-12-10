"use client";

import { FolderOpen, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { DOCUMENT_TYPES, type DocumentType, type StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import type { Session } from "@/lib/session/session";
import { AddDocumentSheet } from "./AddDocumentSheet";
import { BillTotals } from "./BillTotals";
import { DocumentCard } from "./DocumentCard";
import { DocumentView } from "./DocumentView";
import styles from "./DocumentsOverhaul.module.css";
import { TYPE_KEY } from "./labels";

type Open = { kind: "closed" } | { kind: "add"; session: Session } | { kind: "view"; id: string; session: Session };
type Notice = { profileId: string; text: string };

export function DocumentsHeader() {
  const t = useT();
  return <PageHeader title={t("documents.title")} />;
}

export function DocumentWallet() {
  const t = useT();
  const { active, documents, session: manager } = useProfiles();
  const [filter, setFilter] = useState<DocumentType | null>(null);
  const [open, setOpen] = useState<Open>({ kind: "closed" });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [rev, setRev] = useState(0);
  const [list, setList] = useState<{ profileId: string; items: StoredDocument[] } | null>(null);
  const [failed, setFailed] = useState(false);

  // A profile switch closes any sheet, so nothing is saved or shown for the wrong profile.
  const [shownFor, setShownFor] = useState(active?.id);
  if (shownFor !== active?.id) {
    setShownFor(active?.id);
    setOpen({ kind: "closed" });
    setFilter(null);
    setNotice(null);
  }

  const profileId = active?.id;
  useEffect(() => {
    if (!documents || !profileId) return;
    let live = true;
    documents.list(profileId).then(
      (items) => {
        if (!live) return;
        setFailed(false);
        setList({ profileId, items });
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [documents, profileId, rev]);

  if (!active || !documents) return null;
  const all = list && list.profileId === active.id ? list.items : null;
  const items = all?.filter((d) => !filter || d.type === filter) ?? [];
  const opened = open.kind === "view" ? (all?.find((d) => d.id === open.id) ?? null) : null;
  const note = notice && notice.profileId === active.id ? notice.text : null;
  const done = (text: string) => {
    setNotice({ profileId: active.id, text });
    setOpen({ kind: "closed" });
    setRev((r) => r + 1);
  };

  return (
    <>
      <p className="hint">{t("documents.ownCopies")}</p>
      <p className="hint">
        <strong>{t("documents.deviceOnly")}</strong>
      </p>
      <div className="actions">
        <button type="button" className="button button-primary button-large" onClick={() => setOpen({ kind: "add", session: manager.current() })}>
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("documents.add")}
        </button>
      </div>
      <div className="split" style={{ marginTop: 20 }}>
        <div style={{ minWidth: 0 }}>
          {failed && (
            <p className="notice" role="alert">
              {t("documents.loadFailed")}
            </p>
          )}
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          {all === null && !failed && (
            <p className="hint" role="status">
              {t("documents.loading")}
            </p>
          )}
          {all !== null && items.length === 0 && (
            <p className="empty-state">
              <FolderOpen size={24} strokeWidth={1.5} aria-hidden="true" />
              {t(filter ? "documents.emptyFiltered" : "documents.empty")}
            </p>
          )}
          {items.length > 0 && (
            <ul className="rows">
              {items.map((d) => (
                <li key={d.id}>
                  <DocumentCard doc={d} onOpen={() => setOpen({ kind: "view", id: d.id, session: manager.current() })} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className={styles.walletSide}>
          <section className="card" aria-labelledby="doc-filter-heading">
            <h2 id="doc-filter-heading" className="section-heading">{t("documents.filterHeading")}</h2>
            <div className="chip-row" role="radiogroup" aria-label={t("documents.filterAria")}>
              <button type="button" role="radio" aria-checked={filter === null} className="chip" onClick={() => setFilter(null)}>
                {t("documents.filterAll")}
              </button>
              {DOCUMENT_TYPES.map((d) => (
                <button key={d} type="button" role="radio" aria-checked={filter === d} className="chip" onClick={() => setFilter(d)}>
                  {t(TYPE_KEY[d])}
                </button>
              ))}
            </div>
          </section>
          <BillTotals key={active.id} refreshKey={rev} />
        </aside>
      </div>
      {open.kind === "add" && <AddDocumentSheet session={open.session} onClose={() => setOpen({ kind: "closed" })} onSaved={() => done(t("documents.saved"))} />}
      {open.kind === "view" && opened && (
        <DocumentView
          key={opened.id}
          doc={opened}
          session={open.session}
          onClose={() => setOpen({ kind: "closed" })}
          onChanged={() => done(t("documents.updated"))}
          onDeleted={(type) => done(t("documents.deleted", { type }))}
          onBillConfirmed={() => setRev((r) => r + 1)}
        />
      )}
    </>
  );
}
