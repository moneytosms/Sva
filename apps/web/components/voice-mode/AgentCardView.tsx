"use client";

import Link from "next/link";
import { createElement } from "react";
import type { AgentCard } from "@/lib/agent/registry";
import { useT } from "@/lib/i18n/context";
import { cardViewFor } from "./cardViews";
import { DoseCardView } from "./extra/DoseCardView";
import { PlacesCardView } from "./extra/PlacesCardView";
import { VerifyCard } from "./VerifyCard";
import styles from "./VoiceMode.module.css";

// The card union is open, so every field is read defensively.
type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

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
    case "today":
      return <DoseCardView card={card as { kind: "today" | "medicines" } & Record<string, unknown>} className={styles.card} />;
    case "places":
      return <PlacesCardView card={card} className={styles.card} />;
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
          <p style={{ fontSize: "1.125rem", fontWeight: 600 }}>{str(summary.rangeLabel)}</p>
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
          <div style={{ marginTop: 8 }}>
            <Link className="button button-primary button-large button-block" style={{ minHeight: 48 }} href="/summary">
              {t("voiceMode.summary")}
            </Link>
          </div>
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
