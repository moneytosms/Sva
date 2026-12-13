"use client";

import { FolderOpen, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { ReportLinkSheet } from "@/components/ayu/ReportLinkSheet";
import { ChecklistLink } from "@/components/checklists/ChecklistView";
import { useProfiles } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/StateView";
import { DOCUMENT_TYPES, type DocumentType, type StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import type { Session } from "@/lib/session/session";
import { AddDocumentSheet } from "./AddDocumentSheet";
import { BillTotals } from "./BillTotals";
import { DocumentCard } from "./DocumentCard";
import { DocumentView } from "./DocumentView";
import styles from "./DocumentsOverhaul.module.css";
import styles2 from "./DocumentsWallet.module.css";
import { TYPE_KEY } from "./labels";

type Open = { kind: "closed" } | { kind: "add"; session: Session } | { kind: "view"; id: string; session: Session } |
  { kind: "link"; doc: StoredDocument; session: Session };
type Notice = { profileId: string; text: string };

export function DocumentsHeader() {
  const t = useT();
  return (
    <PageHeader title={t("documents.title")}>
      <ChecklistLink />
    </PageHeader>
  );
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
      <div className={styles2.toolbar}>
        <div className={styles2.filters} role="radiogroup" aria-label={t("documents.filterAria")}>
          <button type="button" role="radio" aria-checked={filter === null} className="chip" onClick={() => setFilter(null)}>
            {t("documents.filterAll")}
          </button>
          {DOCUMENT_TYPES.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={filter === d} className="chip" onClick={() => setFilter(d)}>
              {t(TYPE_KEY[d])}
            </button>
          ))}
        </div>
        <button type="button" className={`button button-primary button-large ${styles2.add}`} onClick={() => setOpen({ kind: "add", session: manager.current() })}>
          <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
          {t("documents.add")}
        </button>
      </div>
      <div className="split">
        <div style={{ minWidth: 0 }}>
          {failed && <ErrorState error={null} onRetry={() => setRev((r) => r + 1)} />}
          {note && (
            <p className="hint" role="status">
              {note}
            </p>
          )}
          {all === null && !failed && <LoadingState lines={4} />}
          {all !== null && items.length === 0 && (
            <EmptyState
              icon={<FolderOpen size={24} strokeWidth={1.5} />}
              title={t(filter ? "documents.emptyFiltered" : "documents.empty.title")}
              body={t(filter ? "documents.emptyFiltered" : "documents.empty")}
              action={
                filter ? (
                  <button type="button" className="button button-glass" onClick={() => setFilter(null)}>
                    {t("documents.filterAll")}
                  </button>
                ) : (
                  <button type="button" className="button button-primary" onClick={() => setOpen({ kind: "add", session: manager.current() })}>
                    <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
                    {t("documents.add")}
                  </button>
                )
              }
            />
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
          <BillTotals key={active.id} refreshKey={rev} />
        </aside>
      </div>
      {open.kind === "add" && <AddDocumentSheet session={open.session} onClose={() => setOpen({ kind: "closed" })} onSaved={(doc) => {
        done(t("documents.saved"));
        if (doc.type === "lab_report") setOpen({ kind: "view", id: doc.id, session: open.session });
      }} />}
      {open.kind === "view" && opened && (
        <DocumentView
          key={opened.id}
          doc={opened}
          session={open.session}
          onClose={() => setOpen({ kind: "closed" })}
          onChanged={() => done(t("documents.updated"))}
          onDeleted={(type) => done(t("documents.deleted", { type }))}
          onBillConfirmed={() => setRev((r) => r + 1)}
          onLinkReport={(doc) => setOpen({ kind: "link", doc, session: open.session })}
        />
      )}
      {open.kind === "link" && manager.isCurrent(open.session) && (
        <ReportLinkSheet initialReport={open.doc} onClose={() => setOpen({ kind: "view", id: open.doc.id, session: open.session })} />
      )}
    </>
  );
}
