"use client";

import { useEffect, useRef, useState } from "react";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { PageHeader } from "@/components/shell/AppShell";
import { filterPlaces, KERALA_DISTRICTS } from "@/lib/civic/places";
import { District, Place, PlaceCategory } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";
import { DestinationPreview } from "./places/DestinationPreview";
import { LiveResults } from "./LiveResults";
import { CategoryDetails, CategoryHandoffs, useCategoryLabels } from "./places/registry";

const CATEGORY_OPTIONS: readonly PlaceCategory[] = [
  "district_hospital",
  "jan_aushadhi",
  "pharmacy_24x7",
  "blood_centre",
  "diagnostic_lab",
  "public_toilet",
];

export function readPlacesFilterParams(search: string): { district?: District; category?: PlaceCategory } {
  const params = new URLSearchParams(search);
  const district = District.safeParse(params.get("district"));
  const category = PlaceCategory.safeParse(params.get("category"));
  return {
    ...(district.success ? { district: district.data } : {}),
    ...(category.success ? { category: category.data } : {}),
  };
}

export function PlacesHeader() {
  const t = useT();
  return <PageHeader title={t("places.title")} />;
}

export function Places() {
  const session = useSession();
  return <PlacesContent key={session.id} />;
}

export function PlacesContent({ initialSearch }: { initialSearch?: string }) {
  const t = useT();
  const { session } = useProfiles();
  const initial = initialSearch ? readPlacesFilterParams(initialSearch) : undefined;
  const [district, setDistrict] = useState<District | "">(initial?.district ?? "");
  const [category, setCategory] = useState<PlaceCategory | "">(initial?.category ?? "");
  const [query, setQuery] = useState("");
  const [near, setNear] = useState<{ lat: number; lng: number } | undefined>();
  const [unavailable, setUnavailable] = useState(false);
  const [preview, setPreview] = useState<Place | null>(null);
  const locationButton = useRef<HTMLButtonElement>(null);
  const mounted = useRef(false);
  const request = useRef(0);
  useEffect(() => {
    mounted.current = true;
    const { district: nextDistrict, category: nextCategory } = readPlacesFilterParams(window.location.search);
    if (nextDistrict || nextCategory) {
      Promise.resolve().then(() => {
        if (!mounted.current) return;
        if (nextDistrict) setDistrict(nextDistrict);
        if (nextCategory) setCategory(nextCategory);
      });
    }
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
  const categories = useCategoryLabels();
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
        {CATEGORY_OPTIONS.map((value) => <label className="choice" style={{ paddingInline: "0.625rem" }} key={value}><input type="radio" name="place-category" checked={category === value} onChange={() => setCategory(value)} />{categories[value]}</label>)}
      </fieldset>
      <label className="field"><span className="field-label">{t("places.search")}</span><input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <div className="chip-row"><button type="button" className="button" ref={locationButton} onClick={locate}>{t("places.near")}</button>
        {near && <button type="button" className="button" onClick={() => { request.current += 1; setNear(undefined); setUnavailable(false); locationButton.current?.focus(); }}>{t("places.clear")}</button>}
      </div>
      {near && <p className="hint" role="status">{t("places.using")}</p>}
      {unavailable && <p role="status">{t("places.unavailable")}</p>}
    </section>
    {category && <CategoryHandoffs category={category} />}
    {results.length === 0 ? <p className="card glass" role="status">{t("places.empty")}</p> : results.map((place) => <article className="card glass stack" key={place.id}>
      <div>
        <h2 lang="en">{place.name}</h2>
        <p className="hint">{categories[place.category]} · {districts[place.district]}</p>
      </div>
      <div>
        <p lang="en">{place.address}</p>
        {place.hours ? <p>{t("places.hours", { hours: place.hours })}</p> : <p className="hint">{t("places.hoursMissing")}</p>}
        {place.phone ? <p><a href={`tel:${place.phone}`}>{place.phone}</a></p> : <p className="hint">{t("places.phoneMissing")}</p>}
        <p className="hint">{t("places.sourceLine", { date: place.lastVerified })}</p>
        <div className="actions">
          <button type="button" className="button" onClick={() => setPreview(place)}>{t("places.map")}</button>
          <a className="button" href={place.sourceUrl} target="_blank" rel="noopener noreferrer"
            aria-label={t("places.source", { title: place.sourceTitle })}>{t("places.openSource")}</a>
        </div>
      </div>
      <CategoryDetails place={place} />
    </article>)}
    {category && <LiveResults key={category} category={category} />}
    {preview && <DestinationPreview place={preview} onClose={() => setPreview(null)} />}
  </div>;
}
