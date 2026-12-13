"use client";

import { createElement } from "react";
import { useT } from "@/lib/i18n/context";
import { cardViewFor } from "./cardViews";
import "./extra";
import type { AgentCard } from "./stub";
import styles from "./VoiceMode.module.css";

// The card union is open, so every field is read defensively.
type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const httpsUrl = (v: unknown): string | null => (str(v).startsWith("https://") ? str(v) : null);

export function AgentCardView({ card }: { card: AgentCard }) {
  const t = useT();
  const custom = cardViewFor(card.kind);
  if (custom) return createElement(custom, { card });

  const frame = (title: string, body: React.ReactNode) => (
    <section className={`card glass ${styles.card}`} data-kind={card.kind} aria-label={title}>
      <h2 className="section-title">{title}</h2>
      {body}
    </section>
  );
  const items = (empty: string, entries: React.ReactNode[]) =>
    entries.length ? <ul className="rows">{entries}</ul> : <p className="hint">{empty}</p>;
  const row = (key: string, title: string, meta: string, extra?: React.ReactNode) => (
    <li key={key} className="row">
      <span className="row-title">{title}</span>
      {meta && <span className="row-meta">{meta}</span>}
      {extra}
    </li>
  );
  const fields = (v: unknown) => (
    <dl className={styles.fields}>
      {rows(v).map((f, i) => (
        <div key={i}>
          <dt className="row-meta">{str(f.label)}</dt>
          <dd>{str(f.value)}</dd>
        </div>
      ))}
    </dl>
  );

  switch (card.kind) {
    case "medicines":
      return frame(
        t("voiceMode.medicines"),
        items(t("voiceMode.medicinesNone"), rows(card.items).map((m, i) =>
          row(str(m.id) || String(i), str(m.name), [str(m.detail), list(m.times).join(", ")].filter(Boolean).join(" · ")))),
      );
    case "today":
      return frame(
        t("voiceMode.today"),
        items(t("voiceMode.todayNone"), rows(card.doses).map((d, i) =>
          row(str(d.id) || String(i), str(d.medicine), str(d.when), <span className="state">{str(d.state).replace("_", " ")}</span>))),
      );
    case "places":
      return frame(
        t("voiceMode.places"),
        items(t("voiceMode.placesNone"), rows(card.places).map((p, i) => {
          const url = httpsUrl(p.mapUrl);
          return row(str(p.id) || String(i), str(p.name), str(p.detail), url && (
            <a href={url} target="_blank" rel="noopener noreferrer">{t("voiceMode.map")}</a>
          ));
        })),
      );
    case "transcript":
      return frame(
        t("voiceMode.transcript"),
        <ul className="rows">
          {rows(card.lines).map((l, i) => (
            <li key={i} className="row">
              <span className="state">
                {l.speaker === "doctor" ? t("voiceMode.doctor") : l.speaker === "patient" ? t("voiceMode.patient") : t("voiceMode.speaker")}
              </span>
              <span>{str(l.text)}</span>
            </li>
          ))}
        </ul>,
      );
    case "proposal":
      return frame(str(card.title) || t("voiceMode.proposal"), <><p className="hint">{t("voiceMode.proposal")}</p>{fields(card.fields)}</>);
    case "confirm":
      return frame(str(card.title), <><p>{str(card.readback)}</p>{fields(card.fields)}</>);
    case "dose_logged":
      return frame(
        card.status === "skipped" ? t("voiceMode.skipped") : t("voiceMode.taken"),
        <p>{[str(card.medicine), str(card.time)].filter(Boolean).join(" · ")}</p>,
      );
    case "navigate":
      return null;
    default:
      return frame(str(card.title) || t("voiceMode.summary"), (
        <>
          {list(card.lines).map((line, i) => <p key={i}>{line}</p>)}
          {str(card.text) && <p>{str(card.text)}</p>}
        </>
      ));
  }
}
