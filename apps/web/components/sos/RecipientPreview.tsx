"use client";

import { useEffect, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { listLinks, type CareLink } from "@/lib/account/circle";
import { useAccount } from "@/lib/account/useAccount";
import { sosRecipients } from "@/lib/emergency/sosMessage";
import { useT } from "@/lib/i18n/context";
import { currentMode } from "@/lib/processing/mode";
import { eligible } from "./eligible";

function CirclePreview({ subjectId }: { subjectId: string }) {
  const session = useSession();
  const t = useT();
  const [links, setLinks] = useState<CareLink[] | null>();
  useEffect(() => {
    if (session.signal.aborted || currentMode() !== "connected") return;
    let live = true;
    void listLinks(subjectId, session.signal).then(result => {
      if (live && !session.signal.aborted && currentMode() === "connected")
        setLinks(result.ok ? result.value.filter(link => eligible(link, subjectId)) : null);
    }, () => {
      if (live && !session.signal.aborted) setLinks(null);
    });
    return () => { live = false; };
  }, [subjectId, session]);
  if (!links) return <p role="status">{t(links === null ? "sos.preview.unavailable" : "sos.preview.loading")}</p>;
  if (!links.length) return <p>{t("sos.alert.none")}</p>;
  return <ul>{links.map(link => <li key={link.id}>{link.granteeName || link.relation || t("sos.preview.member")}</li>)}</ul>;
}

// Do not fetch or expose names on the Today dashboard until the preview is opened.
export function RecipientPreview({ bystander, expanded = false }: { bystander: boolean; expanded?: boolean }) {
  const { active } = useProfiles();
  const { status } = useAccount();
  const t = useT();
  const [open, setOpen] = useState(expanded);
  const [revealed, setRevealed] = useState<string>();
  const contacts = sosRecipients(active?.emergencyCard);
  return (
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>{t("sos.preview.title")}</summary>
      {open && <>
        {currentMode() === "device_only" ? <p>{t("sos.alert.deviceOnly")}</p>
          : status === "loading" ? <p>{t("sos.preview.loading")}</p>
          : status !== "signed_in" ? <p>{t("sos.preview.signedOut")}</p>
          : active ? <CirclePreview key={active.id} subjectId={active.id} /> : <p>{t("sos.preview.unavailable")}</p>}
        {contacts.length > 0 && (bystander && revealed !== active?.id
          ? <button type="button" className="button" onClick={() => setRevealed(active?.id)}>{t("sos.preview.reveal")}</button>
          : <ul>{contacts.map(({ name, phone }) => <li key={phone}>{t("sos.texts.smsAria", { name: name || phone })}</li>)}</ul>)}
      </>}
    </details>
  );
}
