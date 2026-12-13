"use client";

import { Sparkles } from "lucide-react";
import { useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { RECORDS_CHANGED } from "@/lib/agent/events";
import { seedDemoSamples } from "@/lib/db/demoSeed";
import { openDb } from "@/lib/db/idb";
import { DEFAULT_TIMEZONE } from "@/lib/db/profiles";
import { useT } from "@/lib/i18n/context";
import { StaleSessionError } from "@/lib/session/session";
import styles from "./SettingsScreen.module.css";
import { SettingsGroup } from "./SettingsUI";

export function LoadDemoSection() {
  const t = useT();
  const { profiles, active, session: manager, createProfile, switchProfile } = useProfiles();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "done" | "error"; text: string } | null>(null);

  async function handleConfirm() {
    setBusy(true);
    setStatus(null);
    try {
      const existing = profiles.find((p) => p.displayName === "Demo" && p.relation === "Demo")
        ?? profiles.find((p) => p.displayName === "Demo");
      const demo = existing
        ? (await switchProfile(existing.id), existing)
        : await createProfile({
            displayName: "Demo",
            relation: "Demo",
            locale: active?.locale ?? "en-IN",
            timezone: active?.timezone ?? DEFAULT_TIMEZONE,
          });

      const runSeed = () =>
        manager.commit(manager.current(), async () => {
          const db = await openDb();
          await seedDemoSamples(db, new Date(), demo.id);
        });

      try {
        await runSeed();
      } catch (err) {
        // Adding a new profile updates ProfileProvider's visible list, which invalidates the session on the next render.
        if (err instanceof StaleSessionError && manager.current().profileId === demo.id) {
          await new Promise((r) => setTimeout(r, 50));
          await runSeed();
        } else {
          throw err;
        }
      }
      if (typeof window !== "undefined") window.dispatchEvent(new Event(RECORDS_CHANGED));
      setConfirmOpen(false);
      setStatus({ kind: "done", text: t("settings.demo.done") });
    } catch {
      setStatus({ kind: "error", text: t("settings.demo.failed") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SettingsGroup>
      <li>
        <button
          type="button"
          className={styles.row}
          style={{ width: "100%", textAlign: "start", background: "none", border: 0, cursor: "pointer" }}
          disabled={busy}
          onClick={() => {
            setStatus(null);
            setConfirmOpen((open) => !open);
          }}
        >
          <span className={styles.icon} aria-hidden="true">
            <Sparkles size={18} strokeWidth={1.75} />
          </span>
          <span className={styles.label}>{t("settings.demo.label")}</span>
        </button>
      </li>
      {confirmOpen && (
        <li style={{ padding: "12px 16px" }}>
          <p className="row-title">{t("settings.demo.confirmTitle")}</p>
          <p className="hint">{t("settings.demo.confirmBody")}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
            <button
              type="button"
              className="button button-primary button-large"
              style={{ minHeight: 48 }}
              disabled={busy}
              onClick={() => void handleConfirm()}
            >
              {t("settings.demo.confirmAction")}
            </button>
            <button
              type="button"
              className="button button-glass button-large"
              style={{ minHeight: 48 }}
              disabled={busy}
              onClick={() => setConfirmOpen(false)}
            >
              {t("settings.demo.cancel")}
            </button>
          </div>
        </li>
      )}
      {status && (
        <li style={{ padding: "8px 16px" }}>
          <p role="status" className={status.kind === "error" ? "error" : "notice"}>
            {status.text}
          </p>
        </li>
      )}
    </SettingsGroup>
  );
}
