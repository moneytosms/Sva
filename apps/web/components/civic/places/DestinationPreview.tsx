"use client";

import type { JSX } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { directionsUrl, isSafeMapsUrl } from "@/lib/civic/maps";
import type { MapsTarget } from "@/lib/civic/maps";
import { useT } from "@/lib/i18n/context";

export function DestinationPreview({ place, onClose }: { place: MapsTarget; onClose: () => void }): JSX.Element {
  return (
    <Sheet title={place.name} onClose={onClose}>
      <DestinationContent place={place} onClose={onClose} />
    </Sheet>
  );
}

// Split from the Sheet so the link can be rendered and tested without the overlay portal.
export function DestinationContent({ place, onClose }: { place: MapsTarget; onClose: () => void }): JSX.Element {
  const t = useT();
  const href = directionsUrl(place);
  return (
    <div className="stack">
      <p lang="en">{place.address}</p>
      <p className="hint">{t("places.preview.note")}</p>
      <div className="actions">
        {isSafeMapsUrl(href) && (
          <a className="button" href={href} target="_blank" rel="noopener noreferrer">{t("places.preview.open")}</a>
        )}
        <button type="button" className="button" onClick={onClose}>{t("places.preview.cancel")}</button>
      </div>
    </div>
  );
}
