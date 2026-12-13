"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { activeGrant, grant, revoke, subscribe, type Grant } from "@/lib/consent/grants";
import { useT } from "@/lib/i18n/context";
import { fetchOcrStatus } from "@/lib/ocr/external";
import { currentMode } from "@/lib/processing/mode";
import { cloudAvailable, cloudProviderName, type CloudProvider, type SttFeature } from "@/lib/voice/cloudSpeech";
import { SettingsCard } from "./SettingsUI";
import styles from "./ProcessingConsentSection.module.css";

type Choice =
  | { feature: SttFeature | "playback"; route: NonNullable<CloudProvider> }
  | { feature: "ocr"; route: "azure-document-intelligence" };

function useTitle({ feature }: Choice) {
  const t = useT();
  switch (feature) {
    case "short_stt": return t("cloudSpeech.short");
    case "consultation_stt": return t("cloudSpeech.visit");
    case "playback": return t("cloudSpeech.playback");
    case "ocr": return t("cloudSpeech.photo");
  }
}

function Facts({ choice }: { choice: Choice }) {
  const t = useT();
  const photo = choice.feature === "ocr";
  const speech = choice.feature === "playback";
  return (
    <dl className={styles.facts}>
      <dt>{t("cloudSpeech.where")}</dt><dd>{t("cloudSpeech.outside")}</dd>
      <dt>{t("cloudSpeech.recipient")}</dt>
      <dd>{photo ? t("cloudSpeech.azureOcr") : choice.route === "azure" ? t("cloudSpeech.provider.azure") : t("cloudSpeech.provider.sarvam")}</dd>
      <dt>{t("cloudSpeech.purpose")}</dt>
      <dd>{photo ? t("cloudSpeech.read") : speech ? t("cloudSpeech.speak") : t("cloudSpeech.transcribe")}</dd>
      <dt>{t("cloudSpeech.sent")}</dt>
      <dd>{photo ? t("cloudSpeech.image") : speech ? t("cloudSpeech.text") : t("cloudSpeech.audio")}</dd>
      <dt>{t("cloudSpeech.retention")}</dt>
      <dd>{photo ? t("cloudSpeech.photoRetention") : t("cloudSpeech.speechRetention")}</dd>
    </dl>
  );
}

// Bind the confirmation to the session in which the preview was opened.
export function ProcessingPreview({ choice, sessionId, onClose, onAllow }: {
  choice: Choice;
  sessionId: string;
  onClose: () => void;
  onAllow: (g: Grant) => void;
}) {
  const t = useT();
  const title = useTitle(choice);
  const { active } = useProfiles();
  const session = useSession();
  if (!active || session.id !== sessionId || session.profileId !== active.id) return null;

  function allow() {
    if (!session.profileId || session.signal.aborted || currentMode() !== "connected" ||
        (choice.feature !== "ocr" && choice.route !== cloudProviderName())) {
      onClose();
      return;
    }
    onAllow(grant({ ...choice, profileId: session.profileId, noticeVersion: 1 }));
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <Facts choice={choice} />
      <p>{t("cloudSpeech.duration", { name: active.displayName })}</p>
      <div className={styles.actions}>
        <button type="button" className="button button-glass" onClick={onClose}>{t("cloudSpeech.later")}</button>
        <button type="button" className="button button-primary" onClick={allow}>{t("cloudSpeech.allow")}</button>
      </div>
    </Sheet>
  );
}

function FeatureRow({ choice, profileId, preview }: { choice: Choice; profileId: string; preview: () => void }) {
  const title = useTitle(choice);
  const enabled = useSyncExternalStore(subscribe,
    () => activeGrant(profileId, choice.feature)?.route === choice.route, () => false);
  return (
    <div className={styles.row}>
      <Switch isSelected={enabled} onChange={(on) => on ? preview() : revoke(profileId, choice.feature)}>
        <span className="row-title">{title}</span>
      </Switch>
      <Facts choice={choice} />
    </div>
  );
}

export function ProcessingConsentSection() {
  const t = useT();
  const { active } = useProfiles();
  const session = useSession();
  const [ready, setReady] = useState<{ speech: boolean; ocr: boolean } | null>(null);
  const [preview, setPreview] = useState<{ choice: Choice; sessionId: string }>();

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);
    void Promise.all([cloudAvailable(fetch, signal), fetchOcrStatus(signal)]).then(([speech, { external }]) => {
      if (!signal.aborted) setReady({ speech, ocr: external.state === "ready" && external.provider === "azure-document-intelligence" });
    });
    return () => controller.abort();
  }, [session]);

  if (!active || active.id !== session.profileId || !ready || currentMode() !== "connected") return null;
  const route = ready.speech && cloudProviderName();
  const choices: Choice[] = [];
  if (route) {
    for (const feature of ["short_stt", "consultation_stt", "playback"] as const) choices.push({ feature, route });
  }
  if (ready.ocr) choices.push({ feature: "ocr", route: "azure-document-intelligence" });
  if (!choices.length) return null;
  const close = () => setPreview(undefined);
  return (
    <SettingsCard>
      <h2 className="section-title">{t("cloudSpeech.heading")}</h2>
      {choices.map((choice) => (
        <FeatureRow key={choice.feature} choice={choice} profileId={active.id}
          preview={() => setPreview({ choice, sessionId: session.id })} />
      ))}
      <p className="row-meta">{t("cloudSpeech.duration", { name: active.displayName })}</p>
      {preview && <ProcessingPreview {...preview} onClose={close} onAllow={close} />}
    </SettingsCard>
  );
}
