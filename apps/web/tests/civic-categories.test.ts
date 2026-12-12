import { describe, expect, it } from "vitest";
import { bloodCentre } from "@/lib/civic/categories/bloodCentre";
import { diagnosticLab } from "@/lib/civic/categories/diagnosticLab";
import { hospital } from "@/lib/civic/categories/hospital";
import { pharmacy } from "@/lib/civic/categories/pharmacy";
import { CATEGORY_MODULES, moduleFor } from "@/lib/civic/categories/registry";
import { toilet } from "@/lib/civic/categories/toilet";
import { Accreditation, Claim, Place, PlaceCategory } from "@/lib/civic/placeSchema";
import { PLACES } from "@/lib/civic/places";

const https = "https://a.in";
const date = "2026-12-01";

describe("place category modules", () => {
  it("keeps every place inside a module that lists its category", () => {
    for (const group of CATEGORY_MODULES) {
      for (const place of group.places) {
        expect(group.categories).toContain(place.category);
      }
    }
  });

  it("moves the 51 seed places into their modules without adding or losing any", () => {
    expect(hospital.places).toHaveLength(21);
    expect(bloodCentre.places).toHaveLength(29);
    expect(pharmacy.places).toHaveLength(1);
    expect(diagnosticLab.places).toHaveLength(0);
    expect(toilet.places).toHaveLength(0);
    expect(PLACES).toHaveLength(51);
    const ids = PLACES.map(({ id }) => id);
    expect(new Set(ids).size).toBe(51);
    expect(ids).toContain("district-model-hospital-peroorkada");
    expect(ids).toContain("district-hospital-nedumangad");
    expect(ids).toContain("in-hospital-pharmacy-government-medical-college-thrissur");
  });

  it("routes each of the six categories to its module", () => {
    expect(moduleFor("district_hospital")).toBe(hospital);
    expect(moduleFor("blood_centre")).toBe(bloodCentre);
    expect(moduleFor("jan_aushadhi")).toBe(pharmacy);
    expect(moduleFor("pharmacy_24x7")).toBe(pharmacy);
    expect(moduleFor("diagnostic_lab")).toBe(diagnosticLab);
    expect(moduleFor("public_toilet")).toBe(toilet);
  });

  it("lists every category in the enum exactly once across modules", () => {
    const listed = CATEGORY_MODULES.flatMap((group) => group.categories);
    expect([...listed].sort()).toEqual([...PlaceCategory.options].sort());
  });
});

describe("evidence fields", () => {
  it("requires a source and check date for a documented yes or no", () => {
    expect(Claim.safeParse({ value: "yes", sourceUrl: null, checked: null }).success).toBe(false);
    expect(Claim.safeParse({ value: "no", sourceUrl: https, checked: date }).success).toBe(true);
    expect(Claim.safeParse({ value: "yes", sourceUrl: "http://a.in", checked: date }).success).toBe(false);
  });

  it("accepts unknown only without a source or date", () => {
    expect(Claim.safeParse({ value: "unknown", sourceUrl: null, checked: null }).success).toBe(true);
    expect(Claim.safeParse({ value: "unknown", sourceUrl: https, checked: date }).success).toBe(false);
  });

  it("accepts an accreditation only from NABL with a https scope", () => {
    const accreditation = { body: "NABL", certificate: "TC-1234", validUntil: "2027-06-30", scopeUrl: https };
    expect(Accreditation.safeParse(accreditation).success).toBe(true);
    expect(Accreditation.safeParse({ ...accreditation, body: "ISO" }).success).toBe(false);
  });

  it("parses a place without the four optional evidence keys", () => {
    expect(Object.keys(PLACES[0])).not.toContain("emergencyDepartment");
    expect(Place.safeParse(PLACES[0]).success).toBe(true);
  });
});
