"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/ProfileProvider";
import type { GuideBlock, GuideSource } from "@/lib/civic/guideSchema";
import {
  type AgePrecheckResult,
  checklistHrefForScheme,
  evaluateAgePrecheck,
  loadSchemeGuides,
} from "@/lib/civic/schemes";
import { useI18n, useT } from "@/lib/i18n/context";
import { type PlayerState, SpeechPlayer } from "@/lib/voice/player";
import styles from "./civic.module.css";

const { covered, notCoveredIds } = loadSchemeGuides();
const schemeNames = {
  "pm-jay": "PM-JAY",
  "ayushman-vay-vandana": "Ayushman Vay Vandana",
  "kasp-karunya": "KASP / Karunya",
  abha: "ABHA",
  esanjeevani: "eSanjeevani",
};
const outcomeMessages = {
  incomplete: "schemes.incomplete",
  age_70_plus_national: "schemes.age70",
  under_70_check_other_schemes: "schemes.under70",
} as const;

function Sources({ sources }: { sources: readonly GuideSource[] }) {
  const t = useT();
  return (
    <details className={styles.sourcesWrap}>
      <summary>{t("schemes.sources")}</summary>
      <ul className={styles.sources}>
        {sources.map((source) => (
          <li key={source.id}>
            <a href={source.url} target="_blank" rel="noopener noreferrer" lang="en-IN">{source.title}</a>
            {" · "}<span lang="en-IN">{source.publisher}</span>
            {" · "}{t("schemes.accessed", { date: source.accessed })}
          </li>
        ))}
      </ul>
    </details>
  );
}

function CitedBlock({ block, sources, lastVerified }: {
  block: GuideBlock;
  sources: readonly GuideSource[];
  lastVerified: string;
}) {
  const t = useT();
  return (
    <div className={styles.guidance}>
      <p lang="en-IN">{block.text}</p>
      {block.caveat && <p className="notice" lang="en-IN">{block.caveat}</p>}
      <p className="hint">{t("schemes.verified", { date: lastVerified })}</p>
      <Sources sources={sources} />
    </div>
  );
}

export function SchemeGuide() {
  const session = useSession();
  return <SchemeGuideContent key={session.id} signal={session.signal} />;
}

function SchemeGuideContent({ signal }: { signal: AbortSignal }) {
  const { locale, t } = useI18n();
  const [guideId, setGuideId] = useState(covered[0]?.id);
  const [age, setAge] = useState("");
  const [state, setState] = useState<"kerala" | "other" | null>(null);
  const [result, setResult] = useState<AgePrecheckResult | null>(null);
  const [audio, setAudio] = useState<PlayerState>("idle");
  const [player] = useState(() => new SpeechPlayer({
    fetch: (...args) => fetch(...args),
    createAudio: () => new Audio(),
    createUrl: (blob) => URL.createObjectURL(blob),
    revokeUrl: (url) => URL.revokeObjectURL(url),
    onState: (next) => { if (!signal.aborted) setAudio(next); },
  }));

  useEffect(() => () => player.stop(), [player]);

  const guide = covered.find(({ id }) => id === guideId);
  const checklistHref = guide ? checklistHrefForScheme(guide.id) : null;
  const busy = audio === "loading" || audio === "playing";

  return (
    <div className="stack" lang={locale}>
      <form className="card glass stack" noValidate onSubmit={(event) => {
        event.preventDefault();
        setResult(evaluateAgePrecheck({ ageYears: age === "" ? null : Number(age), state }));
      }}>
        <h2>{t("schemes.precheck")}</h2>
        <p>{t("schemes.scope")}</p>
        <label className="field">
          {t("schemes.age")}
          <input className="input" type="number" inputMode="numeric" min={0} step={1} value={age} onChange={(event) => {
            setAge(event.target.value);
            setResult(null);
          }} />
        </label>
        <fieldset className="field">
          <legend>{t("schemes.state")}</legend>
          <label className="choice">
            <input type="radio" name="scheme-state" checked={state === "kerala"} onChange={() => {
              setState("kerala");
              setResult(null);
            }} />{t("schemes.kerala")}
          </label>
          <label className="choice">
            <input type="radio" name="scheme-state" checked={state === "other"} onChange={() => {
              setState("other");
              setResult(null);
            }} />{t("schemes.other")}
          </label>
        </fieldset>
        <div className="actions"><button type="submit" className="button button-primary">{t("schemes.check")}</button></div>
        <div role="status">
          {result && <p className="notice">{t(outcomeMessages[result.outcome])}</p>}
        </div>
        {result?.evidence.map(({ block, sources, lastVerified }) => (
          <CitedBlock key={block.id} block={block} sources={sources} lastVerified={lastVerified} />
        ))}
      </form>
      <fieldset className="card glass field">
        <legend>{t("schemes.choose")}</legend>
        {covered.map(({ id, title }) => (
          <label className="choice" key={id}>
            <input type="radio" name="scheme-guide" checked={guideId === id} onChange={() => {
              player.stop();
              setAudio("idle");
              setGuideId(id);
            }} />
            <span lang="en-IN">{title}</span>
          </label>
        ))}
      </fieldset>
      {notCoveredIds.map((id) => <p className="hint" key={id}>{t("schemes.missing", { name: schemeNames[id] })}</p>)}
      {guide && (
        <article className="card glass stack">
          <h2 lang="en-IN">{guide.title}</h2>
          <p className="caption" lang="en-IN">{guide.summary}</p>
          <p className="hint">{t("schemes.verified", { date: guide.lastVerified })}</p>
          <Sources sources={guide.sources} />
          <div className="actions">
            {busy
              ? <button className="button" type="button" onClick={() => player.stop()}>{t("schemes.stop")}</button>
              : <button className="button" type="button" onClick={() => void player.speak(guide.summary, "en-IN", signal)}>{t("schemes.read")}</button>}
            {checklistHref && <Link className="button" href={checklistHref} prefetch={false}>{t("schemes.checklist")}</Link>}
          </div>
          <p className="hint">{t("schemes.processing")}</p>
          <div role="status">
            {audio === "loading" && <p>{t("schemes.loading")}</p>}
            {(audio === "error" || audio === "blocked") && <p>{t("schemes.audioError")}</p>}
          </div>
          {guide.sections.map(({ id, heading, blocks }) => (
            <section className="stack" key={id}>
              <h3 lang="en-IN">{heading}</h3>
              {blocks.map((block) => (
                <CitedBlock key={block.id} block={block} lastVerified={guide.lastVerified}
                  sources={guide.sources.filter(({ id: sourceId }) => block.sourceIds.includes(sourceId))} />
              ))}
            </section>
          ))}
        </article>
      )}
    </div>
  );
}
