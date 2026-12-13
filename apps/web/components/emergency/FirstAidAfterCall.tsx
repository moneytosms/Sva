"use client";

import { FIRST_AID } from "@/content/first-aid";
import { approvedSequence } from "@/lib/emergency/firstAid";
import { useLocale, useT } from "@/lib/i18n/context";

export function FirstAidAfterCall() {
  const t = useT();
  const locale = useLocale();
  const sequence = approvedSequence(FIRST_AID, "fainting", locale);
  if (!sequence) return <p>{t("firstAid.gap")}</p>;
  return (
    <section lang={locale}>
      <ol>{sequence.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
      <p>{t("firstAid.sources", { version: sequence.version })}</p>
      <ul>
        {sequence.sources.map(({ title, url, licence }, index) => (
          <li key={index}><a href={url} rel="noreferrer">{title}</a> ({licence})</li>
        ))}
      </ul>
    </section>
  );
}
