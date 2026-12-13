import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ayuNavigation } from "@/lib/ayu/navigation";
import { placeIntent, placesHref, type PlaceIntent } from "@/lib/ayu/placeIntent";
import { isUrgent } from "@/lib/plan/urgent";

it.each([
  ["nearest hospital in kottayam", "district_hospital", "kottayam"],
  ["jan aushadhi kendra", "jan_aushadhi", undefined],
  ["blood bank thrissur", "blood_centre", "thrissur"],
  ["lab test centre", "diagnostic_lab", undefined],
  ["where is a toilet", "public_toilet", undefined],
  ["കോട്ടയത്തെ ആശുപത്രി", "district_hospital", "kottayam"],
  ["കോട്ടയത്ത് ആശുപത്രി", "district_hospital", "kottayam"],
  ["पास का अस्पताल", "district_hospital", undefined],
  ["aasupathri evide", "district_hospital", undefined],
  ["dawai ki dukan", "pharmacy_24x7", undefined],
  ["ശൗചാലയം എവിടെ", "public_toilet", undefined],
  ["24 hour pharmacy in Kochi", "pharmacy_24x7", "ernakulam"],
])("filters %s", (phrase, category, district) => {
  expect(placeIntent(phrase)).toEqual({category, district});
  expect(ayuNavigation(phrase)).toEqual({kind:"page", href:placesHref(placeIntent(phrase)!)});
});

it.each(["my sister fainted", "what is my dose", "hospital checklist", "lab results", "tell me a joke about a hospital",
  "not a pharmacy", "hospital bill", "show lab and blood bank", "laboratory report", "hospital?district=foo", "don't open hospital",
  "take me to hospital, he is not breathing"])("does not convert %s to search", phrase => {
  expect(placeIntent(phrase)).toBeNull();
});

it("uses encoded filters and keeps checklists separate", () => {
  expect(placesHref({})).toBe("/help/places/");
  expect(placesHref({category:"blood_centre", district:"thrissur"})).toBe("/help/places/?category=blood_centre&district=thrissur");
  expect(placesHref({district:"a&b"} as unknown as PlaceIntent)).toBe("/help/places/?district=a%26b");
  expect(ayuNavigation("hospital checklist")).toEqual({kind:"page",href:"/checklists"});
});

it("keeps existing urgent detection before navigation", () => {
  const phrase = "take me to hospital, he cannot breathe";
  expect(isUrgent(phrase)).toBe(true);
  expect(ayuNavigation(phrase)).toBeNull();
  const src = readFileSync(new URL("../components/ayu/AskAyu.tsx", import.meta.url), "utf8");
  const interrupt = src.indexOf("isUrgent(checked.text)) return interrupt");
  expect(interrupt).toBeGreaterThan(-1);
  expect(src.indexOf("ayuNavigation(checked.text)")).toBeGreaterThan(interrupt);
});

it("allows filtered places outside English UI and speech without opening other commands", () => {
  const src = readFileSync(new URL("../components/ayu/AskAyu.tsx", import.meta.url), "utf8");
  expect(src).toContain('if (checked.ok && onNavigate && !isUrgent(checked.text)) {');
  expect(src).toContain('navigation?.kind === "page" && navigation.href.startsWith("/help/places/?")');
  expect(src).toContain('if (navigation && (places || locale === "en-IN" || voiceLocale === "en-IN"))');
  expect(ayuNavigation("കോട്ടയത്തെ ആശുപത്രി")).toEqual({kind:"page", href:"/help/places/?category=district_hospital&district=kottayam"});
  expect(ayuNavigation("पास का अस्पताल, chest pain")).toBeNull();
});
