"use client";

import { RefreshCw } from "lucide-react";
import { type HealthT, summary } from "@/lib/status/capability";
import { MeaningExplainer } from "@/components/ui/HelpSheet";
import { useT } from "@/lib/i18n/context";
import type { MessageKey } from "@/lib/i18n/messages";
import { useCapability } from "@/lib/status/useCapability";
import { OfflineShellStatus } from "./OfflineShellStatus";

type Provider = HealthT["stt"];

const STATE_LABEL: Record<Provider["state"], MessageKey> = {
  ready: "settings.status.ready",
  starting: "settings.status.starting",
  unavailable: "settings.status.unavailable",
  disabled: "settings.status.off",
};
const STATE_CLASS: Record<Provider["state"], string> = {
  ready: "state state-ready",
  starting: "state state-pending",
  unavailable: "state state-off",
  disabled: "state state-off",
};
const MODE_LABEL: Record<Provider["mode"], MessageKey> = {
  local: "settings.status.local",
  cloud: "settings.status.cloud",
  none: "settings.status.none",
};
const ROWS: { key: "stt" | "tts" | "extraction"; title: MessageKey }[] = [
  { key: "stt", title: "settings.status.stt" },
  { key: "tts", title: "settings.status.tts" },
  { key: "extraction", title: "settings.status.extraction" },
];

export function ServiceStatus() {
  const t = useT();
  const cap = useCapability();
  const health = cap.health;
  return (
    <>
      <OfflineShellStatus />
      <section aria-labelledby="status-heading">
        <h2 id="status-heading" className="section-heading">
          {t("settings.status.heading")}
        </h2>
        <p role="status" className="status-line">
          <span className={`status-dot status-${cap.state}`} aria-hidden="true" />
          {cap.state === "device_only" ? t("processing.status.deviceOnly") : summary(cap)}
        </p>
        {health && (
          <ul className="rows">
            {ROWS.map(({ key, title }) => {
              const p = health[key];
              return (
                <li key={key} className="row">
                  <span className="row-title">{t(title)}</span>
                  <span className={STATE_CLASS[p.state]}>{t(STATE_LABEL[p.state])}</span>
                  <span className="row-meta">{t(MODE_LABEL[p.mode])}</span>
                </li>
              );
            })}
          </ul>
        )}
        <MeaningExplainer>
          <p className="hint">{t("uxPages.meaning.processing")}</p>
        </MeaningExplainer>
        {cap.state !== "checking" && cap.state !== "ready" && cap.state !== "device_only" && (
          <div className="actions">
            <button type="button" className="button button-glass" onClick={cap.recheck}>
              <RefreshCw size={16} strokeWidth={1.75} aria-hidden="true" />
              {t("consultation.record.checkAgain")}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
