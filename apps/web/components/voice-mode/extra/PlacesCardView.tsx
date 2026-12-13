"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LiveCategory, LivePlace } from "@sva/contracts";
import { useSession } from "@/components/ProfileProvider";
import { LiveNotice } from "@/components/civic/LiveResults";
import { AccessibilityList } from "@/components/civic/places/AccessibilityList";
import { accessRows, cleanlinessView, liveAccessRows } from "@/lib/civic/access";
import { placesGrant, roundNear, searchLive, type LiveFailure } from "@/lib/civic/live";
import { directionsUrl } from "@/lib/civic/maps";
import { Accessibility, Cleanliness } from "@/lib/civic/placeSchema";
import { type Coordinates, haversineKm } from "@/lib/civic/places";
import { grant, stillValid, subscribe } from "@/lib/consent/grants";
import { useT } from "@/lib/i18n/context";
import { currentMode } from "@/lib/processing/mode";

type Row = Record<string, unknown>;
type LiveItem = LivePlace & { km?: string; phone?: string | null };

const str = (v: unknown): string => (typeof v === "string" || typeof v === "number" ? String(v) : "");
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : []);
const httpsUrl = (v: unknown): string | null => (str(v).startsWith("https://") ? str(v) : null);
const telHref = (phone: string): string | null => {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits.length >= 3 ? `tel:${digits}` : null;
};

const DISTRICT_CENTRES: Record<string, Coordinates> = {
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  kollam: { lat: 8.8932, lng: 76.6141 },
  pathanamthitta: { lat: 9.2648, lng: 76.7870 },
  alappuzha: { lat: 9.4981, lng: 76.3388 },
  kottayam: { lat: 9.5916, lng: 76.5222 },
  idukki: { lat: 9.9189, lng: 77.1025 },
  ernakulam: { lat: 9.9816, lng: 76.2999 },
  thrissur: { lat: 10.5276, lng: 76.2144 },
  palakkad: { lat: 10.7867, lng: 76.6548 },
  malappuram: { lat: 11.0510, lng: 76.0711 },
  kozhikode: { lat: 11.2588, lng: 75.7804 },
  wayanad: { lat: 11.6854, lng: 76.1320 },
  kannur: { lat: 11.8745, lng: 75.3704 },
  kasaragod: { lat: 12.4996, lng: 74.9869 },
};

function liveCategoryFor(category: string): LiveCategory | null {
  if (category === "blood_centre") return null;
  if (category === "jan_aushadhi" || category === "pharmacy_24x7") return "pharmacy";
  if (category === "district_hospital" || category === "diagnostic_lab" || category === "public_toilet") return category;
  return null;
}

const tapBtn = { minHeight: 48 };
const actionRow = { display: "flex", flexWrap: "wrap" as const, gap: 8, marginTop: 8 };

export function PlacesCardView({ card, className }: { card: { kind: string } & Record<string, unknown>; className?: string }) {
  const t = useT();
  const session = useSession();
  const { profileId } = session;
  const permission = useSyncExternalStore(subscribe, () => placesGrant(profileId), () => null);
  const [askConsent, setAskConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveError, setLiveError] = useState<LiveFailure | null>(null);
  const [fetchedLive, setFetchedLive] = useState<LiveItem[] | null>(null);
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), []);

  const bundled = rows(card.items);
  const initialLive = rows(card.liveResults) as unknown as LiveItem[];
  const liveResults = fetchedLive ?? initialLive;
  const handoffUrl = httpsUrl(card.handoffUrl);
  const category = str(card.category);
  const district = str(card.district);
  const liveCategory = liveCategoryFor(category);
  const canOfferLive = Boolean(liveCategory) && Boolean(card.needsLiveConsent || (!bundled.length && !liveResults.length));
  const needsConsent = canOfferLive && !permission && !liveResults.length;
  const today = new Date();

  function runLiveSearch(allowed = permission) {
    if (!liveCategory || !profileId || session.signal.aborted || task.current) return;
    setLiveError(null);
    if (currentMode() !== "connected") { setLiveError("offline"); return; }
    if (!allowed || !stillValid(allowed)) { setAskConsent(true); return; }
    const ctl = new AbortController();
    task.current = ctl;
    const signal = AbortSignal.any([ctl.signal, session.signal]);
    setBusy(true);

    const finish = (err?: LiveFailure) => {
      if (signal.aborted) return;
      task.current = null;
      setBusy(false);
      if (err) setLiveError(err);
    };

    const exec = async (near: Coordinates | null) => {
      if (signal.aborted || !stillValid(allowed)) return finish("consent");
      const res = await searchLive({ category: liveCategory, near, locality: near ? null : (district || null) }, signal, profileId);
      if (signal.aborted || !stillValid(allowed)) return finish("consent");
      if (!res.ok) return finish(res.reason);
      setFetchedLive(res.data.results.map((p) =>
        near && p.lat !== null && p.lng !== null
          ? { ...p, km: haversineKm(near, { lat: p.lat, lng: p.lng }).toFixed(1) }
          : p));
      finish();
    };

    const fallback = district && DISTRICT_CENTRES[district] ? roundNear(DISTRICT_CENTRES[district].lat, DISTRICT_CENTRES[district].lng) : null;
    try {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        void exec(fallback);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => void exec(roundNear(coords.latitude, coords.longitude)),
        () => void exec(fallback),
        { maximumAge: 60_000, timeout: 4000, enableHighAccuracy: false },
      );
    } catch {
      void exec(fallback);
    }
  }

  function allowLive() {
    setAskConsent(false);
    if (!profileId || session.signal.aborted) return;
    if (currentMode() !== "connected") { setLiveError("offline"); return; }
    runLiveSearch(grant({ profileId, feature: "places_live", route: "google_places", noticeVersion: 1 }));
  }

  const displayedError = liveError ?? (typeof card.liveError === "string" ? (card.liveError as LiveFailure) : null);

  return (
    <section className={`card glass ${className ?? ""}`} data-kind="places" aria-label={t("voiceMode.places")}>
      <h2 className="section-title">{t("voiceMode.places")}</h2>

      {bundled.length > 0 && (
        <ul className="rows">
          {bundled.map((p, i) => {
            const name = str(p.name);
            const address = str(p.address);
            const phone = str(p.phone);
            const tel = phone ? telHref(phone) : null;
            const lat = num(p.lat);
            const lng = num(p.lng);
            const dir = httpsUrl(directionsUrl({ name, address, lat, lng })) ?? httpsUrl(p.mapUrl);
            const accParsed = Accessibility.safeParse(p.accessibility);
            const cleanParsed = Cleanliness.safeParse(p.cleanliness);
            const clean = cleanParsed.success ? cleanlinessView(cleanParsed.data, today) : null;
            return (
              <li key={str(p.id) || String(i)} className="row" style={{ flexDirection: "column", alignItems: "stretch", overflowWrap: "anywhere" }}>
                <span className="row-title">{name}</span>
                {str(p.km) && <span className="row-meta">{t("placesLive.distance", { km: str(p.km) })}</span>}
                {address && <span className="row-meta">{address}</span>}
                {str(p.hours) && <span className="row-meta">{str(p.hours)}</span>}
                {accParsed.success && <AccessibilityList rows={accessRows(accParsed.data)} />}
                {clean?.kind === "observed" && (
                  <p className="row-meta">
                    <a href={clean.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {t("placesToilet.report", { date: clean.observed, source: clean.sourceTitle })}
                    </a>
                  </p>
                )}
                <div style={actionRow}>
                  {dir && (
                    <a className="button button-primary button-large" style={tapBtn} href={dir} target="_blank" rel="noopener noreferrer">
                      {t("places.preview.open")}
                    </a>
                  )}
                  {tel && (
                    <a className="button button-glass button-large" style={tapBtn} href={tel}>
                      {phone}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {liveResults.length > 0 && (
        <div className="stack" style={{ marginTop: bundled.length ? 12 : 0 }}>
          <h3 className="field-label">{t("placesLive.attribution")}</h3>
          <p className="hint">{t("placesLive.unverified")}</p>
          <ul className="rows">
            {liveResults.map((r) => {
              const dir = httpsUrl(directionsUrl({ name: r.name, address: r.address, lat: r.lat, lng: r.lng }));
              const phone = typeof r.phone === "string" ? r.phone : "";
              const tel = phone ? telHref(phone) : null;
              return (
                <li key={r.providerId} className="row" style={{ flexDirection: "column", alignItems: "stretch", overflowWrap: "anywhere" }}>
                  <span className="row-title">{r.name}</span>
                  {r.address && <span className="row-meta">{r.address}</span>}
                  {r.km && <span className="row-meta">{t("placesLive.distance", { km: r.km })}</span>}
                  {r.accessibility && (
                    <>
                      <AccessibilityList rows={liveAccessRows(r.accessibility)} />
                      <p className="row-meta">{t("placesToilet.noReport")}</p>
                    </>
                  )}
                  <div style={actionRow}>
                    {dir && (
                      <a className="button button-primary button-large" style={tapBtn} href={dir} target="_blank" rel="noopener noreferrer">
                        {t("places.preview.open")}
                      </a>
                    )}
                    {tel && (
                      <a className="button button-glass button-large" style={tapBtn} href={tel}>
                        {phone}
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!bundled.length && !liveResults.length && (
        <p className="hint">{t("voiceMode.placesNone")}</p>
      )}

      {busy && <p role="status">{t("placesLive.loading")}</p>}
      {displayedError && <LiveNotice reason={displayedError} />}

      {needsConsent && (
        <div style={{ marginTop: 8 }}>
          <button
            type="button"
            className="button button-primary button-large button-block"
            style={tapBtn}
            disabled={!profileId || busy}
            onClick={() => setAskConsent(true)}
          >
            {t("placesLive.title")}
          </button>
        </div>
      )}

      {handoffUrl && (
        <div style={{ marginTop: 8 }}>
          <a className="button button-primary button-large button-block" style={tapBtn} href={handoffUrl} target="_blank" rel="noopener noreferrer">
            {t("voiceMode.searchMap")}
          </a>
          {card.accessibleMatched === false && !liveResults.length && (
            <p className="hint">{t("voiceMode.mapAccessUnknown")}</p>
          )}
        </div>
      )}

      {askConsent && (
        <div className="notice" role="region" aria-label={t("placesLive.consent")} style={{ marginTop: 8 }}>
          <p style={{ fontWeight: 600 }}>{t("placesLive.consent")}</p>
          <p>{t("placesLive.what")}</p>
          <div style={actionRow}>
            <button className="button button-glass button-large" style={tapBtn} type="button" onClick={() => setAskConsent(false)}>{t("placesLive.cancel")}</button>
            <button className="button button-primary button-large" style={tapBtn} type="button" onClick={allowLive}>{t("placesLive.allow")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
