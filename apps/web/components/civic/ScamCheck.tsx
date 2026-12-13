"use client";

import Link from "next/link";
import { Phone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Steps } from "@/components/ui/Steps";
import { useT } from "@/lib/i18n/context";
import { HELPLINE_1930 } from "@/lib/civic/report1930";
import { buildScamGuidance, MAX_SCAM_TEXT, matchScamSituations, SCAM_SITUATION_TAGS, type ScamSituationTag } from "@/lib/civic/scam";
import { CitedGuidance } from "./CitedGuidance";
import styles from "./civic.module.css";

export function ScamCheck() {
  const t = useT();
  const [selected, setSelected] = useState<ScamSituationTag[]>([]);
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<ReturnType<typeof buildScamGuidance> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [result]);

  function check() {
    moved.current = true;
    setResult(buildScamGuidance([...selected, ...matchScamSituations(description)]));
    setDescription("");
  }

  function toggle(tag: ScamSituationTag, checked: boolean) {
    setSelected((previous) => checked ? [...previous, tag] : previous.filter((item) => item !== tag));
  }

  return (
    <section className="card glass stack">
      <Steps at={result ? 2 : 1} of={2} />
      {result ? (
        <>
          <h2 ref={heading} tabIndex={-1}>{t("civic.scam.warnings")}</h2>
          <p className="muted">{t("civic.scam.explain")}</p>
          {result.warnings.length === 0 && <p>{t("civic.scam.noMatch")}</p>}
          {result.warnings.map((block) => (
            <CitedGuidance key={block.id} block={block} sources={result.sources} lastVerified={result.lastVerified} />
          ))}
          <h3>{t("civic.scam.next")}</h3>
          {result.nextSteps.map((block) => (
            <CitedGuidance key={block.id} block={block} sources={result.sources} lastVerified={result.lastVerified} />
          ))}
          <div className="actions">
            <a className="button button-primary" href={`tel:${HELPLINE_1930}`}>
              <Phone size={18} aria-hidden="true" /> {t("civic.report.call")}
            </a>
            <Link className="button button-secondary" href="/help/1930">{t("civic.report.open")}</Link>
            <button type="button" className="button button-secondary" onClick={() => setResult(null)}>{t("civic.scam.edit")}</button>
          </div>
        </>
      ) : (
        <>
          <h2 ref={heading} tabIndex={-1}>{t("civic.scam.choose")}</h2>
          <fieldset className="field">
            <legend>{t("civic.scam.details")}</legend>
            <div className={styles.options}>
              {SCAM_SITUATION_TAGS.map((tag) => (
                <label key={tag} className="choice">
                  <input type="checkbox" checked={selected.includes(tag)} onChange={(event) => toggle(tag, event.target.checked)} />
                  <span>{t(`civic.tag.${tag}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">
            {t("civic.scam.text")}
            <textarea className="textarea" rows={3} maxLength={MAX_SCAM_TEXT} value={description} aria-describedby="scam-private"
              onChange={(event) => setDescription(event.target.value)} />
          </label>
          <p className="muted" id="scam-private">{t("civic.scam.private")}</p>
          <div className="actions">
            <button type="button" className="button button-primary" onClick={check}>{t("civic.scam.review")}</button>
          </div>
        </>
      )}
    </section>
  );
}
