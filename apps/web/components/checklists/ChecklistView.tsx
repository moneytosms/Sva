"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { CHECKLISTS } from "@/lib/checklists/checklists";
import { matchChecklistToWallet } from "@/lib/checklists/match";
import type { StoredDocument } from "@/lib/db/documents";
import { useT } from "@/lib/i18n/context";
import styles from "./ChecklistView.module.css";

export function ChecklistHeader() {
  const t = useT();
  return <PageHeader title={t("checklists.title")} />;
}

export function ChecklistLink() {
  const t = useT();
  return <Link className="button" href="/checklists">{t("checklists.title")}</Link>;
}

export function ChecklistView() {
  const t = useT();
  const { active, documents, session } = useProfiles();
  const [selected, setSelected] = useState(CHECKLISTS[0].id);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<{ profileId: string; docs: StoredDocument[] | null } | null>(null);
  const [retry, setRetry] = useState(0);
  const profileId = active?.id;
  const [shownFor, setShownFor] = useState(profileId);
  if (shownFor !== profileId) {
    setShownFor(profileId);
    setTicks({});
  }
  useEffect(() => {
    if (!documents || !profileId) return;
    const current = session.current();
    let live = true;
    session.guard(current, documents.list(profileId)).then(
      (docs) => { if (live) setResult({ profileId, docs }); },
      () => { if (live && session.isCurrent(current)) setResult({ profileId, docs: null }); },
    );
    return () => { live = false; };
  }, [documents, profileId, retry, session]);
  const checklist = CHECKLISTS.find((c) => c.id === selected) ?? CHECKLISTS[0];
  const current = result?.profileId === profileId ? result : null;
  const items = matchChecklistToWallet(checklist, current?.docs ?? []);
  return <div className={styles.page}>
    <p>{t("checklists.intro")}</p>
    <p className="hint">{t("checklists.english")}</p>
    <fieldset className={styles.switcher}><legend>{t("checklists.choose")}</legend>
      {CHECKLISTS.map((c) => <label className={styles.option} key={c.id}><input type="radio" name="checklist" checked={selected === c.id} onChange={() => setSelected(c.id)} /> <span lang="en">{c.title}</span></label>)}
    </fieldset>
    <section className="card glass" aria-labelledby="checklist-title">
      <h2 id="checklist-title" lang="en">{checklist.title}</h2>
      <p lang="en">{checklist.summary}</p>
      <p className="hint">{t("checklists.verified", { date: checklist.lastVerified, version: checklist.version })}</p>
      <p className="notice" lang="en">{checklist.caveat}</p>
      <p className="hint">{t("checklists.ticks")}</p>
      {!current && <p role="status">{t("checklists.loading")}</p>}
      {current && !current.docs && <div role="alert"><p>{t("checklists.error")}</p><button type="button" className="button" onClick={() => { setResult(null); setRetry((n) => n + 1); }}>{t("checklists.retry")}</button></div>}
      <ul className={styles.items}>{items.map((item) => {
        const key = `${profileId}:${checklist.id}:${item.id}`;
        return <li key={item.id} className={styles.item}>
          <div><h3 lang="en">{item.label}</h3><p lang="en">{item.detail}</p><p className="hint">{item.sourceIds.map((id) => <a key={id} href={`#source-${id}`}>[{id}] </a>)}</p></div>
          {current?.docs && item.walletDocType !== null && <Link href="/documents" className={styles.wallet}>{item.inWalletCount ? t("checklists.wallet", { count: item.inWalletCount }) : t("checklists.add")}</Link>}
          <label className={styles.ready}><input type="checkbox" checked={!!ticks[key]} onChange={(event) => setTicks({ ...ticks, [key]: event.target.checked })} /> {t("checklists.ready")}</label>
        </li>;
      })}</ul>
      <details className={styles.sources}><summary>{t("checklists.sources")}</summary><ul>{checklist.sources.map((source) => <li id={`source-${source.id}`} key={source.id}><a href={source.url} target="_blank" rel="noopener noreferrer" lang="en">{source.title}</a> ({source.accessed})</li>)}</ul></details>
    </section>
  </div>;
}
