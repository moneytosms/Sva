"use client";

import { useEffect, useState } from "react";
import { saveProcessingMode } from "@/components/processing/apply";
import { openDb } from "@/lib/db/idb";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { currentMode, pendingProcessingMode, type ProcessingMode } from "@/lib/processing/mode";
import { processingModeChanged } from "@/lib/status/useCapability";
import { SettingsCard, SettingsDetail } from "./SettingsUI";

const OPTIONS: { mode: ProcessingMode; label: MessageKey }[] = [
  { mode: "device_only", label: "processing.option.device" },
  { mode: "connected", label: "processing.option.server" },
];
const ON_DEVICE: MessageKey[] = [
  "processing.device.typed",
  "processing.device.transcript",
  "processing.device.review",
  "processing.device.reminders",
  "processing.device.emergency",
  "processing.device.call",
];
const ON_SERVER: MessageKey[] = [
  "processing.server.speech",
  "processing.server.suggestions",
  "processing.server.account",
  "processing.server.circle",
  "processing.server.telegram",
];

async function withDb<T>(work: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const db = await openDb();
  try {
    return await work(db);
  } finally {
    db.close();
  }
}

// On-device voice does not exist yet, so say what device-only turns off before it surprises anyone.
export function DeviceOnlyNotice({ mode }: { mode: ProcessingMode }) {
  const t = useT();
  if (mode !== "device_only") return null;
  return <p className="card glass hint" role="note">{t("processing.device.voiceSoon")}</p>;
}

export function ProcessingSection() {
  const t = useT();
  // null until the stored value is read, so a radio never flashes the wrong mode.
  const [mode, setMode] = useState<ProcessingMode | null>(null);
  const [result, setResult] = useState<"saved" | "failed" | null>(null);

  useEffect(() => {
    let live = true;
    void Promise.resolve(pendingProcessingMode()).then(() => {
      if (live) setMode(currentMode());
    });
    return () => {
      live = false;
    };
  }, []);

  if (mode === null) return null;

  // The checked radio moves only once the write succeeds, so it always shows the mode in force.
  const choose = (next: ProcessingMode) => {
    setResult(null);
    withDb((db) => saveProcessingMode(db, next)).then(
      () => {
        setMode(next);
        setResult("saved");
        processingModeChanged();
      },
      () => setResult("failed"),
    );
  };

  return (
    <section aria-labelledby="processing-heading">
      <h2 id="processing-heading" className="section-heading">
        {t("processing.heading")}
      </h2>
      <fieldset className="field">
        <legend className="field-label">{t("processing.legend")}</legend>
        {OPTIONS.map((o) => (
          <label key={o.mode} className="choice">
            <input type="radio" name="processing-mode" value={o.mode} checked={mode === o.mode} onChange={() => choose(o.mode)} />
            <span>{t(o.label)}</span>
          </label>
        ))}
      </fieldset>
      <DeviceOnlyNotice mode={mode} />
      <p className="hint" role="status">
        {result === "saved" ? t("processing.saved") : result === "failed" ? t("processing.saveFailed") : ""}
      </p>
      <h3 className="row-title">{t("processing.device.heading")}</h3>
      <ul>
        {ON_DEVICE.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
      <h3 className="row-title">{t("processing.server.heading")}</h3>
      <ul>
        {ON_SERVER.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
    </section>
  );
}

export function ProcessingDetail() {
  const t = useT();
  return (
    <SettingsDetail title={t("settings.row.processing")}>
      <SettingsCard>
        <ProcessingSection />
      </SettingsCard>
    </SettingsDetail>
  );
}
