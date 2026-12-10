import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import type { DocumentType } from "@/lib/db/documents";
import type { MessageKey } from "@/lib/i18n/messages";

export const TYPE_KEY: Record<DocumentType, MessageKey> = {
  prescription: "documents.type.prescription",
  lab_report: "documents.type.lab_report",
  bill: "documents.type.bill",
  discharge_summary: "documents.type.discharge_summary",
  insurance_card: "documents.type.insurance_card",
  id_card: "documents.type.id_card",
  other: "documents.type.other",
};

// A blob URL for one stored file, created in a promise callback and revoked on cleanup.
// Use it under a `key` of the document id so a different document never shows a revoked URL.
export function useObjectUrl(profileId: string, id: string, enabled: boolean): string | null {
  const { documents } = useProfiles();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!documents || !enabled) return;
    let live = true;
    let made: string | null = null;
    documents.blob(profileId, id).then(
      (r) => {
        if (!live || !r) return;
        made = URL.createObjectURL(r.blob);
        setUrl(made);
      },
      () => undefined,
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [documents, profileId, id, enabled]);
  return url;
}

export const fileExt = (mime: string) => (mime === "application/pdf" ? "pdf" : "jpg");
