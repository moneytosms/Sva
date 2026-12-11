"use client";

import { useT } from "@/lib/i18n/context";
import type { GuideBlock, GuideSource } from "@/lib/civic/guideSchema";
import styles from "./civic.module.css";

export function CitedGuidance({ block, sources, lastVerified }: {
  block: GuideBlock;
  sources: readonly GuideSource[];
  lastVerified: string;
}) {
  const t = useT();
  return (
    <div className={styles.guidance}>
      <div lang="en-IN">
        <p>{block.text}</p>
        {block.caveat && <p className="muted">{block.caveat}</p>}
      </div>
      <ul className={styles.sources}>
        {sources.filter((source) => block.sourceIds.includes(source.id)).map((source) => (
          <li key={source.id}>
            <a href={source.url} lang="en-IN" target="_blank" rel="noopener noreferrer">{source.title}</a>
          </li>
        ))}
      </ul>
      <p className="muted">{t("civic.guide.verified", { date: lastVerified })}</p>
    </div>
  );
}
