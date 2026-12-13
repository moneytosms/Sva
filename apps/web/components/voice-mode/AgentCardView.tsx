"use client";

import { createElement } from "react";
import type { AgentCard } from "@/lib/agent/registry";
import { useT } from "@/lib/i18n/context";
import { cardViewFor } from "./cardViews";
import { VerifyCard } from "./VerifyCard";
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
  const state = (v: unknown) =>
    v === "upcoming" || v === "due" || v === "snoozed" || v === "not_reported" || v === "taken" || v === "skipped"
      ? t(`ayu.answer.state.${v}`)
      : str(v);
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
          row(str(m.medicationId) || String(i), [str(m.name), str(m.strength)].filter(Boolean).join(" "),
            [str(m.dose), list(m.times).join(", ")].filter(Boolean).join(" · ")))),
      );
    case "today":
      return frame(
        t("voiceMode.today"),
        items(t("voiceMode.todayNone"), rows(card.items).map((d, i) =>
          row(str(d.occurrenceId) || String(i), str(d.name), [str(d.dose), str(d.time)].filter(Boolean).join(" · "),
            <span className="state">{state(d.state)}</span>))),
      );
    case "places": {
      const placeRows = rows(card.items);
      const handoffUrl = httpsUrl(card.handoffUrl);
      return frame(
        t("voiceMode.places"),
        placeRows.length ? (
          items(t("voiceMode.placesNone"), placeRows.map((p, i) => {
            const url = httpsUrl(p.mapUrl);
            return row(str(p.id) || String(i), str(p.name), [str(p.address), str(p.hours), str(p.phone)].filter(Boolean).join(" · "), url && (
              <a href={url} target="_blank" rel="noopener noreferrer">{t("voiceMode.map")}</a>
            ));
          }))
        ) : (
          <>
            <p className="hint">{t("voiceMode.placesNone")}</p>
            {handoffUrl && (
              <>
                <a className="button button-primary button-large button-block" href={handoffUrl} target="_blank" rel="noopener noreferrer">
                  {t("voiceMode.searchMap")}
                </a>
                {card.accessibleMatched === false && (
                  <p className="hint">{t("voiceMode.mapAccessUnknown")}</p>
                )}
              </>
            )}
          </>
        ),
      );
    }
    case "transcript":
      return frame(
        t("voiceMode.transcript"),
        <ul className="rows">
          {rows(card.segments).map((l, i) => (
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
      return <div className={styles.card}><VerifyCard consultationId={str(card.consultationId) || undefined} /></div>;
    case "confirm":
      return frame(str(card.title), <><p>{str(card.readback)}</p>{fields(card.fields)}</>);
    case "dose_logged":
      return frame(
        card.status === "skipped" ? t("voiceMode.skipped") : t("voiceMode.taken"),
        <p>{[str(card.name), str(card.time)].filter(Boolean).join(" · ")}</p>,
      );
    case "summary": {
      const summary = isRow(card.summary) ? card.summary : {};
      return frame(t("voiceMode.summary"), (
        <>
          <p className="hint">{str(summary.rangeLabel)}</p>
          {rows(summary.sections).map((section, i) => (
            <div key={i}>
              <h3 className="field-label">{str(section.heading)}</h3>
              {rows(section.groups).map((group, j) => (
                <div key={j}>
                  <p className="row-meta">{str(group.heading)}</p>
                  {str(group.note) && <p className="hint">{str(group.note)}</p>}
                  {rows(group.items).map((item, k) => <p key={k}>{[str(item.text), ...list(item.details)].join(" · ")}</p>)}
                </div>
              ))}
            </div>
          ))}
        </>
      ));
    }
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
