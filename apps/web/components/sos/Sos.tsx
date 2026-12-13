"use client";

import { useEffect, useState } from "react";
import { CardScreen } from "@/components/emergency/CardScreen";
import { Sheet } from "@/components/ui/Sheet";
import { useT } from "@/lib/i18n/context";
import { RecipientPreview } from "./RecipientPreview";
import { SosButton } from "./SosButton";
import { SosScreen } from "./SosScreen";
import { useSos } from "./useSos";

// One SOS control. `variant="open"` is a plain button that opens the confirm step (for the urgent-help panel).
// `hash` also reacts to `#sos` (confirm step) and `#emergency` (plain card); a visit alone never starts an alert.
// `bystander` hides the active profile's card in the SOS screen until an explicit press (urgent help about someone else).
export function Sos({ variant = "hold", hash = false, bystander = false }: { variant?: "hold" | "open"; hash?: boolean; bystander?: boolean }) {
  const t = useT();
  const sos = useSos();
  const [plainCard, setPlainCard] = useState(false);
  const { state, dispatch } = sos;

  useEffect(() => {
    if (!hash) return;
    const check = () => {
      const h = window.location.hash;
      if (h !== "#sos" && h !== "#emergency") return;
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      if (h === "#sos") dispatch({ type: "openConfirm" });
      else setPlainCard(true);
    };
    const id = window.setTimeout(check, 0);
    window.addEventListener("hashchange", check);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("hashchange", check);
    };
  }, [hash, dispatch]);

  return (
    <>
      {variant === "open" ? (
        <button type="button" className="button button-danger button-large" onClick={() => dispatch({ type: "openConfirm" })}>
          {t("sos.open")}
        </button>
      ) : (
        <>
          <RecipientPreview bystander={bystander} />
          <SosButton sos={sos} />
        </>
      )}
      {state.phase === "confirming" && (
        <Sheet title={t("sos.confirm.title")} onClose={() => dispatch({ type: "close" })}>
          <RecipientPreview bystander={bystander} expanded />
          <div className="actions">
            <button type="button" className="button button-danger button-large" onClick={() => dispatch({ type: "confirm" })}>
              {t("sos.confirm.start")}
            </button>
            <button type="button" className="button button-large" onClick={() => dispatch({ type: "close" })}>
              {t("sos.confirm.notNow")}
            </button>
          </div>
        </Sheet>
      )}
      {state.phase === "active" && <SosScreen sos={sos} bystander={bystander} />}
      {plainCard && (
        <Sheet title={t("visit.emergency.heading")} onClose={() => setPlainCard(false)}>
          <CardScreen />
        </Sheet>
      )}
    </>
  );
}
