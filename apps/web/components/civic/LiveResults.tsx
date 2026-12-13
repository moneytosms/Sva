"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LiveCategory, LivePlace } from "@sva/contracts";
import { useSession } from "@/components/ProfileProvider";
import { Sheet } from "@/components/ui/Sheet";
import { placesGrant, roundNear, searchLive, type LiveFailure } from "@/lib/civic/live";
import type { MapsTarget } from "@/lib/civic/maps";
import { haversineKm, type Coordinates, type PlaceCategory } from "@/lib/civic/places";
import { grant, revoke, stillValid, subscribe, type Grant } from "@/lib/consent/grants";
import { useT } from "@/lib/i18n/context";
import { currentMode } from "@/lib/processing/mode";
import { DestinationPreview } from "./places/DestinationPreview";
import { liveAccessRows } from "@/lib/civic/access";
import { AccessibilityList } from "./places/AccessibilityList";

type Result = LivePlace & { km?: string };
type Failure = LiveFailure | "denied";
type Method = "typed" | "location";

export function LiveNotice({ reason }: { reason: Failure }) {
  const t = useT();
  const labels: Record<Failure, string> = {
    offline: t("placesLive.offline"), unavailable: t("placesLive.unavailable"),
    rate_limited: t("placesLive.rate"), invalid: t("placesLive.invalid"),
    denied: t("placesLive.denied"), consent: t("placesLive.required"),
  };
  return <p role="status">{labels[reason]}</p>;
}

export function GoogleResults({ results }: { results: Result[] }) {
  const t = useT();
  const [preview, setPreview] = useState<MapsTarget | null>(null);
  return (
    <section className="stack">
      <h3>{t("placesLive.attribution")}</h3>
      <p className="hint">{t("placesLive.unverified")}</p>
      {!results.length && <p role="status">{t("placesLive.empty")}</p>}
      {results.map((result) => (
        <article key={result.providerId} style={{ overflowWrap: "anywhere" }}>
          <h4>{result.name}</h4>
          <p>{result.address}</p>
          {result.accessibility && (
            <>
              <AccessibilityList rows={liveAccessRows(result.accessibility)} />
              <p>{t("placesToilet.noReport")}</p>
            </>
          )}
          {result.km && <p>{t("placesLive.distance", { km: result.km })}</p>}
          <button type="button" className="button" onClick={() => setPreview(result)}>{t("placesLive.preview")}</button>
        </article>
      ))}
      {preview && <DestinationPreview place={preview} onClose={() => setPreview(null)} />}
    </section>
  );
}

export function LiveResults({ category }: { category: PlaceCategory }) {
  if (category === "blood_centre") return null;
  return <Search category={category === "jan_aushadhi" || category === "pharmacy_24x7" ? "pharmacy" : category} />;
}

function Search({ category }: { category: LiveCategory }) {
  const t = useT();
  const session = useSession();
  const { profileId } = session;
  const permission = useSyncExternalStore(subscribe, () => placesGrant(profileId), () => null);
  const [method, setMethod] = useState<Method | null>(null);
  const [locality, setLocality] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const [reply, setReply] = useState<{ permission: Grant; results: Result[] } | null>(null);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);

  function start(kind: Method, allowed = permission) {
    if (session.signal.aborted || task.current || !profileId) return;
    setReply(null);
    setError(null);
    if (currentMode() !== "connected") { setError("offline"); return; }
    if (!allowed || !stillValid(allowed)) { setMethod(kind); return; }
    const ctl = new AbortController();
    task.current = ctl;
    const signal = AbortSignal.any([ctl.signal, session.signal]);
    setBusy(true);
    function finish(failure?: Failure) {
      if (signal.aborted) return;
      task.current = null;
      setBusy(false);
      if (failure) setError(failure);
    }
    async function run(near: Coordinates | null) {
      if (signal.aborted || !allowed || !stillValid(allowed)) return finish("consent");
      const response = await searchLive({ category, near, locality: near ? null : locality }, signal, profileId);
      if (signal.aborted || !stillValid(allowed)) return finish("consent");
      if (!response.ok) return finish(response.reason);
      // Only a derived distance survives the search, never the user's coordinates.
      setReply({ permission: allowed, results: response.data.results.map((p) =>
        near && p.lat !== null && p.lng !== null
          ? { ...p, km: haversineKm(near, { lat: p.lat, lng: p.lng }).toFixed(1) }
          : p) });
      finish();
    }
    if (kind === "typed") { void run(null); return; }
    try {
      if (!navigator.geolocation) return finish("denied");
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => void run(roundNear(coords.latitude, coords.longitude)),
        () => finish("denied"),
        { maximumAge: 0, timeout: 8000, enableHighAccuracy: false },
      );
    } catch { finish("denied"); }
  }

  function allow() {
    setMethod(null);
    if (!method || !profileId || session.signal.aborted) return;
    if (currentMode() !== "connected") { setError("offline"); return; }
    start(method, grant({ profileId, feature: "places_live", route: "google_places", noticeVersion: 1 }));
  }

  function disable() {
    if (profileId) revoke(profileId, "places_live");
    task.current?.abort();
    task.current = null;
    setReply(null);
    setLocality("");
    setError(null);
    setBusy(false);
  }

  return (
    <section className="card glass stack" aria-label={t("placesLive.title")}>
      <h2>{t("placesLive.title")}</h2>
      {category === "pharmacy" && <p className="hint">{t("placesLive.pharmacy")}</p>}
      <label className="field">
        <span className="field-label">{t("placesLive.locality")}</span>
        <input className="input" type="search" autoComplete="off" maxLength={80} value={locality}
          disabled={busy} onChange={(event) => setLocality(event.target.value)} />
      </label>
      <div className="actions">
        {/* Keep the Sheet opener focusable during the request. start() rejects repeat activations. */}
        <button className="button" type="button" disabled={!profileId || locality.trim().length < 2} aria-disabled={busy || undefined}
          onClick={() => start("typed")}>{t("placesLive.search")}</button>
        <button className="button" type="button" disabled={!profileId} aria-disabled={busy || undefined}
          onClick={() => start("location")}>{t("placesLive.locate")}</button>
        {permission && <button className="button" type="button" onClick={disable}>{t("placesLive.revoke")}</button>}
      </div>
      {busy && <p role="status">{t("placesLive.loading")}</p>}
      {error && <LiveNotice reason={error} />}
      {reply && permission === reply.permission && <GoogleResults results={reply.results} />}
      {method && (
        <Sheet title={t("placesLive.consent")} onClose={() => setMethod(null)}>
          <p>{t("placesLive.what")}</p>
          <div className="actions">
            <button className="button" type="button" onClick={() => setMethod(null)}>{t("placesLive.cancel")}</button>
            <button className="button button-primary" type="button" onClick={allow}>{t("placesLive.allow")}</button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
