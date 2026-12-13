"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { cloudSpeechHeaders } from "@/lib/voice/cloudSpeech";
import { SpeechPlayer, type PlayerState } from "@/lib/voice/player";
import type { DocumentType } from "@/lib/db/documents";
import { AppointmentsCard, DocumentCard, DocumentsCard, RefillsCard, VisitCard } from "@/lib/agent/extra/cards";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";

type Props = { card: { kind: string } & Record<string, unknown> };
const types: Record<DocumentType, MessageKey> = {
  prescription: "documents.type.prescription", lab_report: "documents.type.lab_report", bill: "documents.type.bill",
  discharge_summary: "documents.type.discharge_summary", insurance_card: "documents.type.insurance_card",
  id_card: "documents.type.id_card", other: "documents.type.other",
};

export function DocumentsView({ card }: Props) {
  const t = useT();
  const parsed = DocumentsCard.safeParse(card);
  if (!parsed.success) return null;
  return <section className="card glass"><h2>{t("documents.title")}</h2>{parsed.data.items.length ? <ul className="rows">{parsed.data.items.map((item) => <li className="row" key={item.id} style={{ overflowWrap: "anywhere" }}><span>{t(types[item.type])}</span><span>{[item.docDate, item.facility].filter(Boolean).join(" · ")}</span></li>)}</ul> : <p>{t("documents.empty")}</p>}</section>;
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
  return <div><button type="button" className="button" onClick={() => busy ? player.stop() : state === "blocked" ? void player.resume() : void player.speak(text, voiceLocale, session.signal)}>{t(busy ? "visit.emergency.stopAudio" : state === "blocked" ? "receipt.read.play" : "visit.emergency.readAloud")}</button>{busy && <p className="ayu-caption" lang={voiceLocale}>{text}</p>}{state === "error" && <p role="status">{t("agentExtra.speechUnavailable")}</p>}</div>;
}

export function DocumentView({ card }: Props) {
  const t = useT();
  const parsed = DocumentCard.safeParse(card);
  if (!parsed.success) return null;
  const doc = parsed.data;
  const speech = [doc.notes, ...doc.lines].filter(Boolean).join("\n");
  return <section className="card glass" style={{ overflowWrap: "anywhere" }}><h2>{t(types[doc.type])}</h2>{doc.date && <p>{doc.date}</p>}{doc.facility && <p>{doc.facility}</p>}{doc.notes && <p>{doc.notes}</p>}{doc.lines.map((line, i) => <p key={i}>{line}</p>)}{speech ? <DocumentAudio text={speech} /> : <p>{t("agentExtra.noDocumentText")}</p>}</section>;
}

export function AppointmentsView({ card }: Props) {
  const t = useT();
  const parsed = AppointmentsCard.safeParse(card);
  if (!parsed.success) return null;
  return <section className="card glass"><h2>{t("today.followUp.allAppointments")}</h2>{parsed.data.items.length ? <ul className="rows">{parsed.data.items.map((item, i) => <li className="row" key={i} style={{ overflowWrap: "anywhere" }}><span>{item.localDate}</span><span>{[item.localTime, item.facility].filter(Boolean).join(" · ")}</span><span>{t(item.status === "reminder" ? "today.followUp.reminder" : "summary.followUp.confirmed")}</span></li>)}</ul> : <p>{t("agentExtra.empty")}</p>}</section>;
}

export function RefillsView({ card }: Props) {
  const t = useT();
  const parsed = RefillsCard.safeParse(card);
  if (!parsed.success) return null;
  return <section className="card glass"><h2>{t("refills.heading")}</h2>{parsed.data.items.length ? <ul className="rows">{parsed.data.items.map((item, i) => <li className="row" key={i} style={{ overflowWrap: "anywhere" }}><span>{item.name}</span><span>{item.known ? `${item.remaining} ${item.unit}` : t("refills.notSet")}</span></li>)}</ul> : <p>{t("refills.empty")}</p>}</section>;
}

export function VisitView({ card }: Props) {
  const t = useT();
  const parsed = VisitCard.safeParse(card);
  if (!parsed.success) return null;
  const { summary, questions } = parsed.data;
  return <section className="card glass" style={{ overflowWrap: "anywhere" }}><h2>{t("summary.title")}</h2><p>{summary.rangeLabel}</p>{summary.sections.map((section) => <section key={section.heading}><h3>{section.heading}</h3><p>{section.intro}</p>{section.groups.map((group) => <div key={group.heading}><h4>{group.heading}</h4>{group.note && <p>{group.note}</p>}{group.items.length ? <ul>{group.items.map((item, i) => <li key={i}><span>{item.text}</span>{item.details.map((detail, j) => <p key={j}>{detail}</p>)}</li>)}</ul> : <p>{t("summary.none")}</p>}</div>)}</section>)}<h3>{t("consultation.question.title")}</h3>{questions.length ? <ul>{questions.map((question, i) => <li key={i}>{question}</li>)}</ul> : <p>{t("agentExtra.empty")}</p>}</section>;
}
