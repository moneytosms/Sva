"use client";

import type { JSX } from "react";
import type { Place, PlaceCategory } from "@/lib/civic/placeSchema";
import { useT } from "@/lib/i18n/context";
import { BloodCentreDetails, BloodCentreHandoffs } from "./BloodCentreDetails";
import { DiagnosticLabDetails, DiagnosticLabHandoffs } from "./DiagnosticLabDetails";
import { HospitalDetails, HospitalHandoffs } from "./HospitalDetails";
import { PharmacyDetails, PharmacyHandoffs } from "./PharmacyDetails";
import { ToiletDetails, ToiletHandoffs } from "./ToiletDetails";

export function CategoryDetails({ place }: { place: Place }): JSX.Element | null {
  switch (place.category) {
    case "district_hospital":
      return <HospitalDetails place={place} />;
    case "jan_aushadhi":
    case "pharmacy_24x7":
      return <PharmacyDetails place={place} />;
    case "blood_centre":
      return <BloodCentreDetails place={place} />;
    case "diagnostic_lab":
      return <DiagnosticLabDetails place={place} />;
    case "public_toilet":
      return <ToiletDetails place={place} />;
  }
}

export function CategoryHandoffs({ category }: { category: PlaceCategory }): JSX.Element | null {
  switch (category) {
    case "district_hospital":
      return <HospitalHandoffs />;
    case "jan_aushadhi":
    case "pharmacy_24x7":
      return <PharmacyHandoffs />;
    case "blood_centre":
      return <BloodCentreHandoffs />;
    case "diagnostic_lab":
      return <DiagnosticLabHandoffs />;
    case "public_toilet":
      return <ToiletHandoffs />;
  }
}

export function useCategoryLabels(): Record<PlaceCategory, string> {
  const t = useT();
  return {
    district_hospital: t("places.districtHospital"),
    jan_aushadhi: t("placesPharmacy.janAushadhi"),
    pharmacy_24x7: t("placesPharmacy.pharmacy"),
    blood_centre: t("placesBlood.title"),
    diagnostic_lab: t("placesLab.title"),
    public_toilet: t("placesToilet.title"),
  };
}
