"use client";

import { FileText } from "lucide-react";
import { useProfiles } from "@/components/ProfileProvider";
import type { StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import { fmtDate } from "@/lib/plan/dates";
import styles from "./documents.module.css";
import { TYPE_KEY, useObjectUrl } from "./labels";

// One row of the wallet. The whole card is the button that opens the document.
export function DocumentCard({ doc, onOpen }: { doc: StoredDocument; onOpen: () => void }) {
  const t = useT();
  const { active } = useProfiles();
  const isImage = doc.mime !== "application/pdf";
  const url = useObjectUrl(doc.profileId, doc.id, isImage && active?.id === doc.profileId);
  const type = t(TYPE_KEY[doc.type]);
  const date = doc.docDate ? fmtDate(doc.docDate) : t("documents.noDate");
  return (
    <button type="button" className={`row-button ${styles.card}`} aria-label={t("documents.cardAria", { type, date })} onClick={onOpen}>
      <span className={styles.thumb} aria-hidden="true">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" width={96} height={96} />
        ) : (
          <FileText size={28} strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className={styles.text}>
        <span className={`chip ${styles.type}`}>{type}</span>
        <span className="row-title">{date}</span>
        {doc.facility && <span className="row-meta">{doc.facility}</span>}
        <span className="row-meta">{t("documents.deviceOnly")}</span>
      </span>
    </button>
  );
}
