"use client";

import { useState } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { useT } from "@/lib/i18n/context";
import { Sheet } from "../ui/Sheet";

// Creates the local dependant and makes it active. /circle then reloads for that profile and shows
// its consent step, so the server registration (with the relation) follows the existing flow.
export function AddDependantSheet({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { addDependant } = useProfiles();
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const valid = name.trim().length > 0 && relation.trim().length > 0;

  const save = () => {
    if (busy || !valid) return;
    setBusy(true);
    setFailed(false);
    // On success the active profile changes and this screen remounts, so there is no state to update.
    addDependant({ displayName: name.trim(), relation: relation.trim() }).catch(() => {
      setBusy(false);
      setFailed(true);
    });
  };

  return (
    <Sheet title={t("circle.add.button")} onClose={onClose}>
      <div className="field">
        <label className="field-label" htmlFor="dependant-name">
          {t("circle.add.name")}
        </label>
        <input id="dependant-name" className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field">
        <label className="field-label" htmlFor="dependant-relation">
          {t("circle.add.relation")}
        </label>
        <input
          id="dependant-relation"
          className="input"
          value={relation}
          maxLength={40}
          placeholder={t("circle.add.relationExample")}
          onChange={(e) => setRelation(e.target.value)}
        />
      </div>
      {failed && (
        <p className="notice" role="alert">
          {t("circle.add.error")}
        </p>
      )}
      <div className="actions">
        <button type="button" className="button button-primary" disabled={busy || !valid} onClick={save}>
          {busy ? t("circle.saving") : t("circle.add.save")}
        </button>
      </div>
    </Sheet>
  );
}
