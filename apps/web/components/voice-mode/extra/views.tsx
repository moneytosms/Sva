"use client";

import type { DocumentType } from "@/lib/db/documents";
import { AppointmentsCard, DocumentCard, DocumentsCard, RefillsCard } from "@/lib/agent/extra/cards";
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
  return <section><h2>{t("documents.title")}</h2>{parsed.data.items.length ? <ul className="rows">{parsed.data.items.map((item) => <li className="row" key={item.id} style={{ overflowWrap: "anywhere" }}><span>{t(types[item.type])}</span><span>{[item.docDate, item.facility].filter(Boolean).join(" · ")}</span></li>)}</ul> : <p>{t("documents.empty")}</p>}</section>;
}

export function DocumentView({ card }: Props) {
  const t = useT();
  const parsed = DocumentCard.safeParse(card);
  if (!parsed.success) return null;
  const doc = parsed.data;
  return <section style={{ overflowWrap: "anywhere" }}><h2>{t(types[doc.type])}</h2>{doc.date && <p>{doc.date}</p>}{doc.facility && <p>{doc.facility}</p>}{doc.notes && <p>{doc.notes}</p>}{doc.lines.map((line, i) => <p key={i}>{line}</p>)}</section>;
}

export function AppointmentsView({ card }: Props) {
  const t = useT();
  const parsed = AppointmentsCard.safeParse(card);
  if (!parsed.success) return null;
  return <section><h2>{t("today.followUp.allAppointments")}</h2>{parsed.data.items.length ? <ul className="rows">{parsed.data.items.map((item, i) => <li className="row" key={i} style={{ overflowWrap: "anywhere" }}><span>{item.localDate}</span><span>{[item.localTime, item.facility].filter(Boolean).join(" · ")}</span><span>{t(item.status === "reminder" ? "today.followUp.reminder" : "summary.followUp.confirmed")}</span></li>)}</ul> : <p>{t("agentExtra.empty")}</p>}</section>;
}

export function RefillsView({ card }: Props) {
  const t = useT();
  const parsed = RefillsCard.safeParse(card);
  if (!parsed.success) return null;
  return <section><h2>{t("refills.heading")}</h2>{parsed.data.items.length ? <ul className="rows">{parsed.data.items.map((item, i) => <li className="row" key={i} style={{ overflowWrap: "anywhere" }}><span>{item.name}</span><span>{item.known ? `${item.remaining} ${item.unit}` : t("refills.notSet")}</span></li>)}</ul> : <p>{t("refills.empty")}</p>}</section>;
}
