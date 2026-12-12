"use client";

import { useRef, useState } from "react";
import { useReturnFocus } from "@/lib/a11y/focusReturn";
import { EXPORT_STORES, type ExportStore, exportFileName, type ProfileExport } from "@/lib/db/export";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { useProfiles, useSession } from "./ProfileProvider";

export const LABEL_KEYS: Record<ExportStore, MessageKey> = {
  consultations: "settings.export.label.consultations",
  transcriptRevisions: "settings.export.label.transcriptRevisions",
  consents: "settings.export.label.consents",
  candidates: "settings.export.label.candidates",
  medicationPlans: "settings.export.label.medicationPlans",
  followUps: "settings.export.label.followUps",
  measurementTasks: "settings.export.label.measurementTasks",
  doseReports: "settings.export.label.doseReports",
  reminderPrefs: "settings.export.label.reminderPrefs",
  snoozes: "settings.export.label.snoozes",
  observations: "settings.export.label.observations",
  symptoms: "settings.export.label.symptoms",
  documents: "settings.export.label.documents",
  documentBlobs: "settings.export.label.documentBlobs",
  visitRecordings: "settings.export.label.visitRecordings",
  visitAudioChunks: "settings.export.label.visitAudioChunks",
  inbox: "settings.export.label.inbox",
  sharing: "settings.export.label.sharing",
  refills: "settings.export.label.refills",
  bills: "bills.exportLabel",
  civicCards: "civic.report.savedList",
};

// The preview is tied to the session it was built in. Switching profile starts a
// new session, so an open preview closes and can never download another profile.
export function ExportProfile() {
  const { active, exporter, session } = useProfiles();
  const s = useSession();
  const t = useT();
  const [preview, setPreview] = useState<{ sid: string; data: ProfileExport } | null>(null);
  const [msg, setMsg] = useState<{ sid: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  useReturnFocus(preview?.sid === s.id && preview.data.profile.id === active?.id, startRef);
  if (!active || !exporter) return null;
  const open = preview && preview.sid === s.id && preview.data.profile.id === active.id ? preview.data : null;
  const note = msg && msg.sid === s.id ? msg.text : null;

  const start = () => {
    const cur = session.current();
    setBusy(true);
    setMsg(null);
    session.guard(cur, exporter.build(active.id)).then(
      (data) => {
        setBusy(false);
        setPreview({ sid: cur.id, data });
      },
      () => {
        setBusy(false);
        if (session.isCurrent(cur)) setMsg({ sid: cur.id, text: t("settings.export.error") });
      },
    );
  };

  const download = (data: ProfileExport) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName(data.profile, new Date(data.generatedAt));
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setPreview(null);
    setMsg({ sid: s.id, text: t("settings.export.downloaded", { file: a.download }) });
  };

  return (
    <section className="section" aria-labelledby="export-heading">
      <h2 id="export-heading" className="section-heading">
        {t("settings.export.heading")}
      </h2>
      {!open && (
        <>
          <div className="actions">
            <button ref={startRef} type="button" className="button" disabled={busy} onClick={start}>
              {t("settings.export.start")}
            </button>
          </div>
        </>
      )}
      {open && (
        <>
          <p className="empty">
            <strong>{open.profile.displayName}</strong> · {t("settings.export.scope", { name: open.profile.displayName })}
          </p>
          <ul className="rows">
            {EXPORT_STORES.map(({ store }) => (
              <li key={store} className="row">
                <span>{t(LABEL_KEYS[store])}</span>
                <span className="row-title">{open.counts[store]}</span>
              </li>
            ))}
          </ul>
          <p className="hint">{t("settings.export.notIncluded")}</p>
          <p className="hint">{t("settings.export.notEncrypted")}</p>
          <div className="actions">
            <button type="button" className="button button-primary" onClick={() => download(open)}>
              {t("settings.export.download")}
            </button>
            <button type="button" className="button" onClick={() => setPreview(null)}>
              {t("settings.export.cancel")}
            </button>
          </div>
        </>
      )}
      {note && (
        <p className="hint" role="status">
          {note}
        </p>
      )}
    </section>
  );
}
