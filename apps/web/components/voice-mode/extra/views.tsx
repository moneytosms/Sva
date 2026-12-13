"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DocumentCard as WalletDocumentCard } from "@/components/documents/DocumentCard";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { AppointmentsCard, DocumentCard, DocumentsCard, RefillsCard, VisitCard } from "@/lib/agent/extra/cards";
import type { DocumentType, StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { cloudSpeechHeaders } from "@/lib/voice/cloudSpeech";
import { SpeechPlayer, type PlayerState } from "@/lib/voice/player";

type Props = { card: { kind: string } & Record<string, unknown> };
const types: Record<DocumentType, MessageKey> = {
  prescription: "documents.type.prescription", lab_report: "documents.type.lab_report", bill: "documents.type.bill",
  discharge_summary: "documents.type.discharge_summary", insurance_card: "documents.type.insurance_card",
  id_card: "documents.type.id_card", other: "documents.type.other",
};
const tapBtn = { minHeight: 48 };

function fallbackStoredDoc(item: { id: string; type: DocumentType; docDate: string | null; facility: string | null }, profileId: string): StoredDocument {
  return {
    id: item.id,
    profileId,
    type: item.type,
    docDate: item.docDate,
    facility: item.facility,
    notes: null,
    mime: "image/jpeg",
    byteSize: 1,
    width: 1,
    height: 1,
    ocr: null,
  };
}

export function DocumentsView({ card }: Props) {
  const t = useT();
  const { session: manager, active, documents } = useProfiles();
  const session = useSession();
  const [openId, setOpenId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<Record<string, StoredDocument>>({});
  const parsed = DocumentsCard.safeParse(card);
  const profileId = session.profileId;
  const idsKey = parsed.success ? parsed.data.items.map((item) => item.id).join(",") : "";

  useEffect(() => {
    if (!idsKey || !profileId || !documents || active?.id !== profileId) return;
    let live = true;
    const ids = idsKey.split(",");
    void (async () => {
      try {
        const docs = await manager.guard(session, Promise.all(ids.map((id) => documents.get(profileId, id))));
        if (!live) return;
        const map: Record<string, StoredDocument> = {};
        for (const doc of docs) {
          if (doc) map[doc.id] = doc;
        }
        setLoaded(map);
      } catch {
        // Guard rejects on profile switch; ignore stale load.
      }
    })();
    return () => { live = false; };
  }, [idsKey, profileId, documents, active?.id, session, manager]);

  if (!parsed.success) return null;
  const openDoc = openId ? loaded[openId] : null;
  const openItem = openId ? parsed.data.items.find((i) => i.id === openId) : null;

  return (
    <section className="card glass" style={{ width: "100%", maxWidth: 520, overflowWrap: "anywhere" }}>
      <h2 className="section-title">{t("documents.title")}</h2>
      {parsed.data.items.length ? (
        <ul className="rows">
          {parsed.data.items.map((item) => {
            const doc = loaded[item.id] ?? fallbackStoredDoc(item, profileId ?? "");
            const isOpen = openId === item.id;
            return (
              <li key={item.id} className="row" style={{ flexDirection: "column", alignItems: "stretch" }}>
                <WalletDocumentCard doc={doc} onOpen={() => setOpenId(isOpen ? null : item.id)} />
                {isOpen && (openDoc || openItem) && (
                  <div style={{ marginTop: 8 }}>
                    <DocumentView
                      card={{
                        kind: "document",
                        type: (openDoc ?? item).type,
                        date: openDoc ? openDoc.docDate : item.docDate,
                        facility: (openDoc ?? item).facility,
                        notes: openDoc?.notes ?? null,
                        lines: openDoc?.ocr?.lines.map((line) => line.text) ?? [],
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hint">{t("documents.empty")}</p>
      )}
    </section>
  );
}

function DocumentAudio({ text }: { text: string }) {
  const t = useT();
  const session = useSession();
  const { voiceLocale } = useProfiles();
  const profileId = useRef(session.profileId);
  profileId.current = session.profileId;
  const [state, setState] = useState<PlayerState>("idle");
  const [player] = useState(() => new SpeechPlayer({
    fetch: (...args) => fetch(...args), createAudio: () => new Audio(),
    createUrl: (blob) => URL.createObjectURL(blob), revokeUrl: (url) => URL.revokeObjectURL(url),
    onState: setState, speechHeaders: () => cloudSpeechHeaders(profileId.current), preferDeviceVoice: true,
  }));
  useEffect(() => () => player.stop(), [player, session.id, text]);
  const busy = state === "loading" || state === "playing";
  return (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        className="button button-primary button-large"
        style={tapBtn}
        onClick={() => busy ? player.stop() : state === "blocked" ? void player.resume() : void player.speak(text, voiceLocale, session.signal)}
      >
        {t(busy ? "visit.emergency.stopAudio" : state === "blocked" ? "receipt.read.play" : "visit.emergency.readAloud")}
      </button>
      {busy && <p className="ayu-caption" lang={voiceLocale}>{text}</p>}
      {state === "error" && <p role="status">{t("agentExtra.speechUnavailable")}</p>}
    </div>
  );
}

export function DocumentView({ card }: Props) {
  const t = useT();
  const parsed = DocumentCard.safeParse(card);
  if (!parsed.success) return null;
  const doc = parsed.data;
  const speech = [doc.notes, ...doc.lines].filter(Boolean).join("\n");
  return (
    <section className="card glass" style={{ width: "100%", maxWidth: 520, overflowWrap: "anywhere" }}>
      <h2 className="section-title">{t(types[doc.type])}</h2>
      {doc.date && <p style={{ fontSize: "1.125rem", fontWeight: 600 }}>{doc.date}</p>}
      {doc.facility && <p className="row-meta">{doc.facility}</p>}
      {doc.notes && <p>{doc.notes}</p>}
      {doc.lines.map((line, i) => <p key={i}>{line}</p>)}
      {speech ? <DocumentAudio text={speech} /> : <p className="hint">{t("agentExtra.noDocumentText")}</p>}
    </section>
  );
}

export function AppointmentsView({ card }: Props) {
  const t = useT();
  const parsed = AppointmentsCard.safeParse(card);
  if (!parsed.success) return null;
  return (
    <section className="card glass" style={{ width: "100%", maxWidth: 520, overflowWrap: "anywhere" }}>
      <h2 className="section-title">{t("today.followUp.allAppointments")}</h2>
      {parsed.data.items.length ? (
        <ul className="rows">
          {parsed.data.items.map((item, i) => (
            <li className="row" key={i} style={{ flexDirection: "column", alignItems: "stretch" }}>
              <span className="row-title" style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                {[item.localDate, item.localTime].filter(Boolean).join(" · ")}
              </span>
              <span className="row-meta">
                {[item.facility, t(item.status === "reminder" ? "today.followUp.reminder" : "summary.followUp.confirmed")].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{t("agentExtra.empty")}</p>
      )}
      <div style={{ marginTop: 8 }}>
        <Link className="button button-primary button-large button-block" style={tapBtn} href="/appointments">
          {t("today.followUp.allAppointments")}
        </Link>
      </div>
    </section>
  );
}

export function RefillsView({ card }: Props) {
  const t = useT();
  const parsed = RefillsCard.safeParse(card);
  if (!parsed.success) return null;
  return (
    <section className="card glass" style={{ width: "100%", maxWidth: 520, overflowWrap: "anywhere" }}>
      <h2 className="section-title">{t("refills.heading")}</h2>
      {parsed.data.items.length ? (
        <ul className="rows">
          {parsed.data.items.map((item, i) => (
            <li className="row" key={i} style={{ justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
              <span className="row-title">{item.name}</span>
              <span style={{ fontSize: "1.125rem", fontWeight: 600 }}>
                {item.known ? `${item.remaining} ${item.unit ?? ""}`.trim() : t("refills.notSet")}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{t("refills.empty")}</p>
      )}
      <div style={{ marginTop: 8 }}>
        <Link className="button button-primary button-large button-block" style={tapBtn} href="/medicines">
          {t("refills.heading")}
        </Link>
      </div>
    </section>
  );
}

export function VisitView({ card }: Props) {
  const t = useT();
  const parsed = VisitCard.safeParse(card);
  if (!parsed.success) return null;
  const { summary, questions } = parsed.data;
  return (
    <section className="card glass" style={{ width: "100%", maxWidth: 520, overflowWrap: "anywhere" }}>
      <h2 className="section-title">{t("summary.title")}</h2>
      <p style={{ fontSize: "1.125rem", fontWeight: 600 }}>{summary.rangeLabel}</p>
      {summary.sections.map((section) => (
        <section key={section.heading}>
          <h3 className="field-label">{section.heading}</h3>
          <p className="hint">{section.intro}</p>
          {section.groups.map((group) => (
            <div key={group.heading}>
              <p className="row-meta">{group.heading}</p>
              {group.note && <p className="hint">{group.note}</p>}
              {group.items.length ? (
                <ul>
                  {group.items.map((item, i) => (
                    <li key={i}>
                      <span>{item.text}</span>
                      {item.details.map((detail, j) => <p key={j} className="row-meta">{detail}</p>)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="hint">{t("summary.none")}</p>
              )}
            </div>
          ))}
        </section>
      ))}
      <h3 className="field-label">{t("consultation.question.title")}</h3>
      {questions.length ? (
        <ul>{questions.map((question, i) => <li key={i}>{question}</li>)}</ul>
      ) : (
        <p className="hint">{t("agentExtra.empty")}</p>
      )}
      <div style={{ marginTop: 8 }}>
        <Link className="button button-primary button-large button-block" style={tapBtn} href="/summary">
          {t("summary.title")}
        </Link>
      </div>
    </section>
  );
}
