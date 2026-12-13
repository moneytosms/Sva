import type { District, PlaceCategory } from "@/lib/civic/placeSchema";
import { isUrgent } from "@/lib/plan/urgent";
import { scopeOf } from "./scope";

export type PlaceIntent = { category?: PlaceCategory; district?: District };

// Pending native review. Long phrases precede their shorter alternatives.
const categories: Record<PlaceCategory, string[]> = {
  jan_aushadhi: ["jan aushadhi kendra", "jan aushadhi", "jan aushadi", "janaushadhi", "jan oushadhi", "ജൻ ഔഷധി", "ജൻ ഔഷധി കേന്ദ്രം", "ജനൗഷധി", "जन औषधि केंद्र", "जन औषधि", "जनऔषधि"],
  blood_centre: ["blood bank", "blood centre", "blood center", "രക്ത ബാങ്ക്", "ബ്ലഡ് ബാങ്ക്", "रक्त बैंक", "ब्लड बैंक", "rakta bank", "rakthabank"],
  diagnostic_lab: ["lab test centre", "lab test center", "diagnostic lab", "laboratory", "lab", "labs", "ലാബ്", "പരിശോധനാ കേന്ദ്രം", "जाँच केंद्र", "लैब", "jaanch kendra", "labu"],
  pharmacy_24x7: ["24 hour pharmacy", "24x7 pharmacy", "pharmacy", "medical store", "chemist", "മരുന്നുകട", "ഫാർമസി", "दवा की दुकान", "फार्मेसी", "marunnukada", "dawai ki dukan"],
  public_toilet: ["public toilet", "toilet", "toilets", "restroom", "ശൗചാലയം", "ടോയ്‌ലറ്റ്", "शौचालय", "टॉयलेट", "shauchalay", "shauchalayam"],
  district_hospital: ["district hospital", "hospital", "hospitals", "ആശുപത്രി", "ആസ്പത്രി", "अस्पताल", "हॉस्पिटल", "aspatal", "asupathri", "aasupathri", "ashupathri"],
};

const districts: Record<District, string[]> = {
  thiruvananthapuram: ["trivandrum", "തിരുവനന്തപുരം", "തിരുവനന്തപുരത്ത്", "തിരുവനന്തപുരത്തെ", "तिरुवनंतपुरम", "त्रिवेंद्रम"],
  kollam: ["കൊല്ലം", "കൊല്ലത്ത്", "കൊല്ലത്തെ", "कोल्लम"],
  pathanamthitta: ["പത്തനംതിട്ട", "പത്തനംതിട്ടയിൽ", "पतनमतिट्टा"],
  alappuzha: ["alleppey", "ആലപ്പുഴ", "ആലപ്പുഴയിൽ", "अलप्पुझा", "अलेप्पी"],
  kottayam: ["കോട്ടയം", "കോട്ടയത്ത്", "കോട്ടയത്തെ", "കോട്ടയത്തുള്ള", "कोट्टायम", "कोट्टयम"],
  idukki: ["ഇടുക്കി", "ഇടുക്കിയിൽ", "इडुक्की"],
  ernakulam: ["kochi", "cochin", "എറണാകുളം", "കൊച്ചി", "എറണാകുളത്ത്", "എറണാകുളത്തെ", "കൊച്ചിയിൽ", "एर्नाकुलम", "एरणाकुलम", "कोच्चि", "कोचीन"],
  thrissur: ["thrissuril", "തൃശൂർ", "തൃശ്ശൂർ", "തൃശ്ശൂരിലെ", "തൃശൂരിലെ", "തൃശ്ശൂരിൽ", "തൃശൂരിൽ", "त्रिशूर", "त्रिश्शूर"],
  palakkad: ["പാലക്കാട്", "പാലക്കാട്ട്", "पालक्काड", "पालक्कड़"],
  malappuram: ["മലപ്പുറം", "മലപ്പുറത്ത്", "മലപ്പുറത്തെ", "मलप्पुरम"],
  kozhikode: ["calicut", "കോഴിക്കോട്", "കോഴിക്കോട്ട്", "കോഴിക്കോട്ടെ", "कोझिकोड", "कालीकट"],
  wayanad: ["വയനാട്", "വയനാട്ടിൽ", "वायनाड"],
  kannur: ["കണ്ണൂർ", "കണ്ണൂരിൽ", "कन्नूर"],
  kasaragod: ["kasargod", "കാസർഗോഡ്", "കാസർകോട്", "കാസർഗോഡിൽ", "कासरगोड"],
};

const words = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[‌‍]/gu, "").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
const qualifiers = new Set(words(
  "please where is a the nearest nearby near me to in at around here find take show go open closest locate can i get " +
  "എവിടെ എവിടെയാണ് എവിടെയുണ്ട് അടുത്ത അടുത്തുള്ള സമീപം ഇവിടെ കാണിക്കുക കാണിക്കൂ അടുത്തായി " +
  "पास का की के कहाँ कहां है नजदीकी नज़दीकी दिखाओ दिखाइए ढूँढो ढूंढो में सबसे " +
  "evide evideya aduthu aduthulla kaaniku kahan hai paas ka ki ke najdik nazdeek dikhao dikhaiye mein",
).split(" "));

function aliases<K extends string>(table: Record<K, string[]>, includeKey = false) {
  return (Object.keys(table) as K[]).flatMap(key =>
    (includeKey ? [key, ...table[key]] : table[key]).map(label => ({ key, phrase: " " + words(label) + " " })),
  ).sort((a,b) => b.phrase.length - a.phrase.length);
}
const facilities = aliases(categories);
const areas = aliases(districts, true);

export function placeIntent(text: string): PlaceIntent | null {
  if (isUrgent(text) || scopeOf(text).kind !== "in_scope") return null;
  let rest = " " + words(text) + " ";
  const facility = facilities.find(item => rest.includes(item.phrase));
  if (!facility) return null;
  rest = rest.replace(facility.phrase, " ");
  const area = areas.find(item => rest.includes(item.phrase));
  if (area) rest = rest.replace(area.phrase, " ");
  // Reject additional clauses, negation, multiple destinations and personal record requests.
  if (rest.split(" ").some(token => token && !qualifiers.has(token))) return null;
  return area ? { category: facility.key, district: area.key } : { category: facility.key };
}

export function placesHref(intent: PlaceIntent): `/help/places/${string}` {
  const params = new URLSearchParams();
  if (intent.category) params.set("category", intent.category);
  if (intent.district) params.set("district", intent.district);
  return params.size ? `/help/places/?${params}` : "/help/places/";
}
