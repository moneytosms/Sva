"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { filterPlaces, KERALA_DISTRICTS } from "@/lib/civic/places";
import type { PlaceCategory } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";

type District = (typeof KERALA_DISTRICTS)[number];

export function PlacesHeader() {
  const t = useT();
  return <PageHeader title={t("places.title")} />;
}

export function Places() {
  const session = useSession();
  return <PlacesContent key={session.id} />;
}

function PlacesContent() {
  const t = useT();
  const { session } = useProfiles();
  const [district, setDistrict] = useState<District | "">("");
  const [category, setCategory] = useState<PlaceCategory | "">("");
  const [query, setQuery] = useState("");
  const [near, setNear] = useState<{ lat: number; lng: number } | undefined>();
  const [unavailable, setUnavailable] = useState(false);
  const locationButton = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);
  const request = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current += 1; };
  }, []);

  const districts: Record<District, string> = {
    thiruvananthapuram: t("places.thiruvananthapuram"), kollam: t("places.kollam"),
    pathanamthitta: t("places.pathanamthitta"), alappuzha: t("places.alappuzha"),
    kottayam: t("places.kottayam"), idukki: t("places.idukki"),
    ernakulam: t("places.ernakulam"), thrissur: t("places.thrissur"),
    palakkad: t("places.palakkad"), malappuram: t("places.malappuram"),
    kozhikode: t("places.kozhikode"), wayanad: t("places.wayanad"),
    kannur: t("places.kannur"), kasaragod: t("places.kasaragod"),
  };
  const categories: Partial<Record<PlaceCategory, string>> = {
    district_hospital: t("places.districtHospital"), blood_centre: t("places.bloodCentre"),
    jan_aushadhi: t("places.janAushadhi"), pharmacy_24x7: t("places.pharmacy"),
  };
  const categoryOptions: PlaceCategory[] = ["blood_centre", "district_hospital", "jan_aushadhi", "pharmacy_24x7"];
  const results = filterPlaces({ district: district || undefined, category: category || undefined, query, near });
  function locate() {
    const current = session.current();
    const id = ++request.current;
    setUnavailable(false);
    if (!navigator.geolocation) { setUnavailable(true); return; }
    const valid = () => mounted.current && request.current === id && session.isCurrent(current);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (valid()) setNear({ lat: Number(coords.latitude.toFixed(2)), lng: Number(coords.longitude.toFixed(2)) });
      },
      () => { if (valid()) { setNear(undefined); setUnavailable(true); } },
      { maximumAge: 60000, timeout: 5000, enableHighAccuracy: false },
    );
  }
  return <div className="stack">
    <p className="notice">{t("places.intro")}</p>
    <section className="card glass stack">
      <label className="field"><span className="field-label">{t("places.district")}</span>
        <select className="select" value={district} onChange={(event) => {
          const selected = KERALA_DISTRICTS.find((value) => value === event.target.value);
          setDistrict(selected ?? "");
        }}><option value="">{t("places.allDistricts")}</option>
          {KERALA_DISTRICTS.map((value) => <option key={value} value={value}>{districts[value]}</option>)}
        </select>
      </label>
      <fieldset className="field"><legend className="field-label">{t("places.category")}</legend>
        <label className="choice"><input type="radio" name="place-category" checked={category === ""} onChange={() => setCategory("")} />{t("places.all")}</label>
        {categoryOptions.map((value) => <label className="choice" style={{ paddingInline: "0.625rem" }} key={value}><input type="radio" name="place-category" checked={category === value} onChange={() => setCategory(value)} />{categories[value]}</label>)}
      </fieldset>
      <label className="field"><span className="field-label">{t("places.search")}</span><input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="chip-row"><button type="button" className="button" ref={locationButton} onClick={locate}>{t("places.near")}</button>
        {near && <button type="button" className="button" onClick={() => { request.current += 1; setNear(undefined); setUnavailable(false); locationButton.current?.focus(); }}>{t("places.clear")}</button>}
      </div>
      {near && <p className="hint" role="status">{t("places.using")}</p>}
      {unavailable && <p role="status">{t("places.unavailable")}</p>}
    </section>
    {results.length === 0 ? <p className="card glass" role="status">{t("places.empty")}</p> : results.map((place) => <article className="card glass stack" key={place.id}>
      <div>
        <h2 lang="en">{place.name}</h2>
        <p className="hint">{categories[place.category] ?? ""} · {districts[place.district]}</p>
      </div>
      <div>
        <p lang="en">{place.address}</p>
        {place.hours && <p>{t("places.hours", { hours: place.hours })}</p>}
        {place.phone && <p><a href={`tel:${place.phone}`}>{place.phone}</a></p>}
        <p className="hint">{t("places.verified", { date: place.lastVerified })}</p>
        <div className="actions">
          <a className="button" href={place.mapUrl} target="_blank" rel="noopener noreferrer">{t("places.map")}</a>
          <a className="button" href={place.sourceUrl} target="_blank" rel="noopener noreferrer"
            aria-label={t("places.source", { title: place.sourceTitle })}>{t("places.openSource")}</a>
        </div>
      </div>
    </article>)}
  </div>;
}
