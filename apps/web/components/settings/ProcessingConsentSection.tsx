"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { CatalogueRoute } from "@sva/contracts";
import type { z } from "zod";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { activeGrant, grant, revoke, subscribe, type Grant } from "@/lib/consent/grants";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { fetchCatalogue, intentRouteKey } from "@/lib/ayu/routedIntent";
import { fetchOcrStatus } from "@/lib/ocr/external";
import { currentMode } from "@/lib/processing/mode";
import { cloudAvailable, cloudProviderName, type CloudProvider, type SttFeature } from "@/lib/voice/cloudSpeech";
import { SettingsCard } from "./SettingsUI";
import styles from "./ProcessingConsentSection.module.css";

type Route = z.infer<typeof CatalogueRoute>;
// Features answered by a server catalogue route; the grant names that route and version.
// consultation_stt here is the visit-recording job (#380); the live recorder's grant names a provider instead.
type RoutedFeature = "intent" | "extraction" | "consultation_stt";
const ROUTED: Record<RoutedFeature, Route["capability"]> = { intent: "intent", extraction: "extraction", consultation_stt: "stt_long" };

type Choice =
  | { feature: SttFeature | "playback"; route: NonNullable<CloudProvider> }
  | { feature: "ocr"; route: "azure-document-intelligence" }
  | { feature: RoutedFeature; route: string; catalogue: Route };

const routedChoice = (feature: RoutedFeature, catalogue: Route): Choice => ({ feature, route: intentRouteKey(catalogue), catalogue });

function useTitle(choice: Choice) {
  const t = useT();
  if (choice.feature === "consultation_stt" && "catalogue" in choice) return t("cloudSpeech.visitBatch", { label: choice.catalogue.label });
  switch (choice.feature) {
    case "intent": return t("cloudSpeech.intent", { label: choice.catalogue.label });
    case "extraction": return t("cloudSpeech.extraction", { label: choice.catalogue.label });
    case "short_stt": return t("cloudSpeech.short");
    case "consultation_stt": return t("cloudSpeech.visit");
    case "playback": return t("cloudSpeech.playback");
    case "ocr": return t("cloudSpeech.photo");
  }
}

const PURPOSE = {
  intent: "cloudSpeech.intentPurpose", extraction: "cloudSpeech.extractionPurpose", consultation_stt: "cloudSpeech.visitBatchPurpose",
} as const satisfies Record<RoutedFeature, MessageKey>;
const SENT = {
  intent: "cloudSpeech.question", extraction: "cloudSpeech.visitText", consultation_stt: "cloudSpeech.visitAudio",
} as const satisfies Record<RoutedFeature, MessageKey>;

// What a catalogue route does with the data, as its own catalogue entry declares it.
function RoutedFacts({ feature, catalogue }: { feature: RoutedFeature; catalogue: Route }) {
  const t = useT();
  const names = catalogue.processors.map((p) => p.region ? `${p.name} (${p.region})` : p.name).join(", ");
  return (
    <dl className={styles.facts}>
      <dt>{t("cloudSpeech.where")}</dt><dd>{t("cloudSpeech.outside")}</dd>
      <dt>{t("cloudSpeech.recipient")}</dt><dd>{names}</dd>
      <dt>{t("cloudSpeech.purpose")}</dt>
      <dd>{t(PURPOSE[feature])}</dd>
      <dt>{t("cloudSpeech.sent")}</dt>
      <dd>{t(SENT[feature])}</dd>
      <dt>{t("cloudSpeech.retention")}</dt><dd>{t(`cloudSpeech.retain.${catalogue.retention}`)}</dd>
      {feature === "consultation_stt" && <><dt>{t("cloudSpeech.deleting")}</dt><dd>{t("cloudSpeech.batchDeletion")}</dd></>}
      <dt>{t("cloudSpeech.training")}</dt><dd>{t(`cloudSpeech.train.${catalogue.training}`)}</dd>
    </dl>
  );
}

function Facts({ choice }: { choice: Choice }) {
  const t = useT();
  if ("catalogue" in choice) return <RoutedFacts feature={choice.feature} catalogue={choice.catalogue} />;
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
        (choice.feature !== "ocr" && !("catalogue" in choice) && choice.route !== cloudProviderName())) {
      onClose();
      return;
    }
    onAllow(grant({ feature: choice.feature, route: choice.route, profileId: session.profileId, noticeVersion: 1 }));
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
  // false until the catalogue answers; an empty list means no approved route is available.
  const [routes, setRoutes] = useState<Route[] | false>(false);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);
    void Promise.all([cloudAvailable(fetch, signal), fetchOcrStatus(signal)]).then(([speech, { external }]) => {
      if (!signal.aborted) setReady({ speech, ocr: external.state === "ready" && external.provider === "azure-document-intelligence" });
    });
    return () => controller.abort();
  }, [session]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, session.signal]);
    void fetchCatalogue(signal).then((catalogue) => {
      if (!signal.aborted) setRoutes(catalogue ? catalogue.routes.filter((r) => r.availability === "available") : []);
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
  for (const [feature, capability] of Object.entries(ROUTED) as [RoutedFeature, Route["capability"]][]) {
    for (const r of routes || []) if (r.capability === capability) choices.push(routedChoice(feature, r));
  }
  if (!choices.length) return null;
  const close = () => setPreview(undefined);
  return (
    <SettingsCard>
      <h2 className="section-title">{t("cloudSpeech.heading")}</h2>
      {choices.map((choice) => (
        <FeatureRow key={`${choice.feature}:${choice.route}`} choice={choice} profileId={active.id}
          preview={() => setPreview({ choice, sessionId: session.id })} />
      ))}
      <p className="row-meta">{t("cloudSpeech.duration", { name: active.displayName })}</p>
      {preview && <ProcessingPreview {...preview} onClose={close} onAllow={close} />}
    </SettingsCard>
  );
}
