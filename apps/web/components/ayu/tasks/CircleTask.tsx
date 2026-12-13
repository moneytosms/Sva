"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { fetchCircle } from "@/lib/account/circleView";
import { useAccount } from "@/lib/account/useAccount";
import type { AyuTask } from "@/lib/ayu/tasks";
import { circleFacts, matchPeople, type CircleFacts } from "@/lib/ayu/tasks/circle";
import { ageLabel, isStale } from "@/lib/circle/pill";
import { smsHref, smsNumber, whatsAppHref } from "@/lib/emergency/sosMessage";
import { useT } from "@/lib/i18n/context";
import { createT } from "@/lib/i18n/t";
import { platformName } from "@/lib/platform/runtime";
import { currentMode } from "@/lib/processing/mode";

export function checkInText(name: string, t = createT("en-IN")) {
  return t("ayuCircle.text", { name });
}

type Props = { task: Extract<AyuTask, { kind: "circleStatus" }>; onDone: () => void };
type Person = CircleFacts & { scopes: string[]; uniqueName: boolean };
type Channel = "sms" | "whatsapp";

export function CircleTask({ task, onDone }: Props) {
  const t = useT();
  const account = useAccount();
  const current = useSession();
  const [s] = useState(current);
  if (s.id !== current.id) return null;
  if (currentMode() === "device_only" || account.status !== "signed_in" || !account.user) {
    return <div className="stack">
      <p>{t(currentMode() === "device_only" ? "ayuCircle.device" : "ayuCircle.signIn")}</p>
      <button type="button" className="button" onClick={onDone}>{t("today.sheet.close")}</button>
    </div>;
  }
  return <CircleSummary key={account.user.id} task={task} onDone={onDone} />;
}

function CircleSummary({ task, onDone }: Props) {
  const t = useT();
  const { active, session } = useProfiles();
  const s = useSession();
  const [people, setPeople] = useState<Person[]>();
  const [person, select] = useState<Person>();
  const [text, setText] = useState<string>();
  const [channel, setChannel] = useState<Channel>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const live = useRef(false);
  const sending = useRef(false);
  const name = task.request.name;
  useEffect(() => {
    if (currentMode() === "device_only" || !active || active.id !== s.profileId || !session.isCurrent(s)) return;
    live.current = true;
    let dropped = false;
    const timer = setInterval(() => setNow(new Date()), 60_000);
    void fetchCircle(s.signal).then(result => {
      if (dropped || !live.current || !session.isCurrent(s) || currentMode() === "device_only") return;
      if (!result.ok) {
        setNotice(t("circle.error.load"));
        return;
      }
      const all = result.data.people;
      const matches = matchPeople(all, name).map(p => ({
        ...circleFacts(p, new Date()), scopes: [...p.scopes],
        uniqueName: all.filter(other => other.displayName.toLowerCase() === p.displayName.toLowerCase()).length === 1,
      }));
      setPeople(matches);
      if (matches.length === 1 && (!name || matches[0].displayName.toLowerCase() === name.toLowerCase())) select(matches[0]);
    });
    return () => {
      live.current = false;
      dropped = true;
      clearInterval(timer);
    };
  }, [active, name, s, session, t]);
  if (!active || active.id !== s.profileId) return null;
  const contacts = active.emergencyCard?.contacts.filter(c =>
    person?.uniqueName && c.name.toLowerCase() === person.displayName.toLowerCase()
  ) ?? [];
  const number = contacts.length === 1 ? smsNumber(contacts[0].phone) : "";
  const phone = /^\+?[1-9]\d{9,14}$/.test(number) ? number : "";
  const valid = () => live.current && session.isCurrent(s) && currentMode() !== "device_only";
  const handoff = async () => {
    if (!valid() || !person || !text?.trim() || sending.current || (phone && !channel)) return;
    sending.current = true;
    setBusy(true);
    setNotice("");
    try {
      const fresh = await fetchCircle(s.signal);
      if (!valid()) return;
      if (!fresh.ok) {
        setNotice(t("circle.error.load"));
        return;
      }
      const same = fresh.data.people.find(p => p.subjectId === person.personId);
      if (!same || same.displayName !== person.displayName || !person.scopes.every(scope => same.scopes.some(v => v === scope))
          || (phone && fresh.data.people.filter(p => p.displayName.toLowerCase() === person.displayName.toLowerCase()).length !== 1)) {
        setNotice(t("ayuCircle.revoked", { name: person.displayName }));
        select(undefined);
        setPeople(undefined);
        setText(undefined);
        return;
      }
      if (!phone) {
        await navigator.clipboard.writeText(text);
        if (valid()) setNotice(t("ayuCircle.copied"));
      } else {
        const href = channel === "sms" ? smsHref(phone, text, platformName() === "ios") : whatsAppHref(phone, text);
        window.location.assign(href);
      }
    } catch {
      if (valid()) setNotice(t("circle.error.generic"));
    } finally {
      sending.current = false;
      if (valid()) setBusy(false);
    }
  };
  const counts = person?.counts;
  return <div className="stack">
    <h3>{t("ayuCircle.title")}</h3>
    {!people ? !notice && <p>{t("circleView.loading")}</p> : !people.length ? <p>{t("ayuCircle.empty")}</p>
      : !person ? people.map(p => <button type="button" className="button" key={p.personId} onClick={() => select(p)}>{p.displayName}</button>)
      : <>
        <strong>{person.displayName}</strong>
        {person.publishedAt ? <time dateTime={person.publishedAt}>
          {t("ayuCircle.shared", { age: ageLabel(person.publishedAt, now, active.locale) })}
        </time> : <p>{t("circleView.noSummary")}</p>}
        {(person.stale || isStale(person.publishedAt, now)) && <p>{t("circleView.stale")}</p>}
        {counts && <ul>
          <li>{t("today.dose.takenWord")}: {counts.taken}</li>
          <li>{t("today.dose.skippedWord")}: {counts.skipped}</li>
          <li>{t("circleView.dotNotReported")}: {counts.notReported}</li>
        </ul>}
        {text === undefined ? <button type="button" className="button" onClick={() => setText(checkInText(person.displayName, t))}>
          {t("ayuCircle.check")}
        </button> : <>
          {phone && <fieldset disabled={busy}>
            <legend>{t("ayuCircle.channel")} · {phone}</legend>
            {(["sms", "whatsapp"] as const).map(app => <label key={app}>
              <input type="radio" name="check-in" checked={channel === app} onChange={() => setChannel(app)} />
              {t(app === "sms" ? "sos.texts.sms" : "sos.texts.whatsapp")}
            </label>)}
          </fieldset>}
          <label>{t("ayuCircle.message")}<textarea disabled={busy} value={text} onChange={e => setText(e.target.value)} /></label>
          {phone && <p>{t("ayuCircle.notice")}</p>}
          <button type="button" className="button" disabled={busy || !text.trim() || (!!phone && !channel)} onClick={handoff}>
            {t(phone ? "ayuCircle.send" : "ayuCircle.copy")}
          </button>
        </>}
      </>}
    {notice && <p role="status">{notice}</p>}
    <button type="button" className="button" onClick={() => { live.current = false; onDone(); }}>
      {t(text === undefined ? "today.sheet.close" : "today.dose.cancel")}
    </button>
  </div>;
}
