// Client port of backend/app/providers/rules_indic.py (#32): Malayalam and Hindi
// rules for deterministic extraction. No model, no drug list.
// Matching runs on a normalized copy (Indic digits to ASCII, atomic chillu and old
// ZWJ chillu to one form, ZWJ/ZWNJ and nukta dropped, NFD inside Malayalam and
// Devanagari blocks) with an index map back to exact Unicode code-point offsets.
// Native-script phrases apply to every transcript; romanized Hindi applies only to
// hi-IN and romanized Malayalam only to ml-IN so English words are not misread.
import { cpLen } from "@sva/contracts";

export const IND = "ऀ-ॣ०-ॿഀ-ൿ";
export const L = `(?<![\\p{L}\\p{M}\\p{N}_${IND}])`;
export const R = `(?![\\p{L}\\p{M}\\p{N}_${IND}])`;
export const NUM = "[0-9]+(?:\\.[0-9]+)?";
export const DROP = [
  "़",
  "‌",
  "‍"
];
export const CHILLU = {
  "ൺ": "ണ്",
  "ൻ": "ന്",
  "ർ": "ര്",
  "ൽ": "ല്",
  "ൾ": "ള്",
  "ൿ": "ക്"
};
export const UNITS = {
  "mg": [
    [
      "മില്ലിഗ്രാം",
      "മെില്ലിഗ്രാം",
      "മി.ഗ്രാം",
      "मिलीग्राम",
      "मिलिग्राम",
      "मि.ग्रा.",
      "मि.ग्रा"
    ],
    [],
    []
  ],
  "mcg": [
    [
      "മൈക്രോഗ്രാം",
      "माइक्रोग्राम"
    ],
    [],
    []
  ],
  "g": [
    [
      "ഗ്രാം",
      "ग्राम"
    ],
    [],
    []
  ],
  "ml": [
    [
      "മില്ലിലിറ്റർ",
      "മി.ലി.",
      "മി.ലി",
      "मिलीलीटर",
      "मि.ली.",
      "मि.ली"
    ],
    [],
    []
  ]
};
export const STRENGTH_WORDS = {
  "5": [
    [
      "അഞ്ച്",
      "पांच"
    ],
    [],
    []
  ],
  "10": [
    [
      "പത്ത്",
      "दस"
    ],
    [],
    []
  ],
  "20": [
    [
      "ഇരുപത്",
      "बीस"
    ],
    [],
    []
  ],
  "25": [
    [
      "ഇരുപത്തഞ്ച്",
      "ഇരുപത്തിയഞ്ച്",
      "पच्चीस"
    ],
    [],
    []
  ],
  "40": [
    [
      "നാൽപത്",
      "നാല്പത്",
      "चालीस"
    ],
    [],
    []
  ],
  "50": [
    [
      "അമ്പത്",
      "पचास"
    ],
    [],
    []
  ],
  "100": [
    [
      "നൂറ്",
      "സൗ",
      "सौ",
      "एक सौ"
    ],
    [],
    []
  ],
  "250": [
    [
      "ഇരുനൂറ്റമ്പത്",
      "ഇരുനൂറ്റി അമ്പത്",
      "ढाई सौ",
      "दो सौ पचास"
    ],
    [],
    []
  ],
  "500": [
    [
      "അഞ്ഞൂറ്",
      "അഞ്ഞൂർ",
      "पांच सौ"
    ],
    [],
    []
  ],
  "1000": [
    [
      "ആയിരം",
      "हजार",
      "एक हजार"
    ],
    [],
    []
  ]
};
export const COUNTS = {
  "1": [
    [
      "ഒന്ന്",
      "ഒരു",
      "एक"
    ],
    [
      "ek"
    ],
    [
      "onnu",
      "oru"
    ]
  ],
  "2": [
    [
      "രണ്ട്",
      "രണ്ടു",
      "दो"
    ],
    [
      "do"
    ],
    [
      "randu",
      "rendu"
    ]
  ],
  "3": [
    [
      "മൂന്ന്",
      "तीन"
    ],
    [
      "teen"
    ],
    [
      "moonnu",
      "munnu"
    ]
  ]
};
export const EITHER = {
  "1": [
    [
      "ഒന്നോ"
    ],
    [],
    [
      "onno"
    ]
  ],
  "2": [
    [
      "രണ്ടോ"
    ],
    [],
    [
      "rando"
    ]
  ],
  "3": [
    [
      "മൂന്നോ"
    ],
    [],
    [
      "moonno"
    ]
  ]
};
export const TABLET = [
  [
    "ഗുളിക",
    "ഗുളികകൾ",
    "गोली",
    "गोलियाँ",
    "गोलियां",
    "टैबलेट",
    "टेबलेट",
    "tablet",
    "tablets",
    "tab",
    "tabs"
  ],
  [
    "goli",
    "goliyan"
  ],
  [
    "gulika",
    "gulikakal"
  ]
];
export const CAPSULE = [
  [
    "ക്യാപ്സ്യൂൾ",
    "कैप्सूल",
    "capsule",
    "capsules"
  ],
  [],
  []
];
export const SEP = [
  [
    "या",
    "अथवा",
    "से",
    "അല്ലെങ്കിൽ",
    "മുതൽ",
    "or",
    "to"
  ],
  [
    "ya",
    "se"
  ],
  [
    "allenkil",
    "muthal"
  ]
];
export const UPTO = [
  [
    "വരെ",
    "तक"
  ],
  [
    "tak"
  ],
  [
    "vare"
  ]
];
export const MANY = [
  [
    "മൂന്ന്",
    "നാല്",
    "तीन",
    "चार"
  ],
  [
    "teen",
    "char"
  ],
  [
    "moonnu",
    "munnu",
    "naalu"
  ]
];
export const TIMES = [
  [
    "बार",
    "നേരം",
    "തവണ"
  ],
  [
    "baar",
    "bar"
  ],
  [
    "neram",
    "thavana"
  ]
];
export const DAY = [
  [
    "दिन में",
    "ദിവസം"
  ],
  [
    "din mein",
    "din me"
  ],
  [
    "divasam"
  ]
];
export const DAILY = [
  [
    "എല്ലാ ദിവസവും",
    "ദിവസവും",
    "ദിവസേന",
    "रोज़",
    "रोज़ाना",
    "हर दिन",
    "प्रतिदिन",
    "दिन में एक बार",
    "ദിവസം ഒരു നേരം",
    "ദിവസവും ഒരു നേരം"
  ],
  [
    "roz",
    "roj",
    "rozana",
    "har din",
    "din mein ek baar",
    "din me ek baar"
  ],
  [
    "divasavum",
    "ella divasavum",
    "divasena",
    "divasam oru neram",
    "divasavum oru neram"
  ]
];
export const WEEKLY = [
  [
    "ആഴ്ചയിൽ ഒരിക്കൽ",
    "ആഴ്ചയിൽ ഒരു തവണ",
    "എല്ലാ ആഴ്ചയും",
    "हर हफ़्ते",
    "हफ़्ते में एक बार",
    "हर सप्ताह",
    "सप्ताह में एक बार"
  ],
  [
    "har hafte",
    "hafte mein ek baar",
    "hafte me ek baar"
  ],
  [
    "aazhchayil orikkal",
    "ella aazhchayum"
  ]
];
export const OTHER_SCHEDULE = [
  [
    "ज़रूरत पड़ने पर",
    "ज़रूरत हो तो",
    "एक दिन छोड़कर",
    "ആവശ്യമുള്ളപ്പോൾ",
    "ആവശ്യമെങ്കിൽ",
    "ഒന്നിടവിട്ട ദിവസം",
    "ഒന്നിടവിട്ട ദിവസങ്ങളിൽ"
  ],
  [
    "zaroorat padne par",
    "ek din chhod kar",
    "ek din chhodkar"
  ],
  [
    "aavashyamullappol"
  ]
];
export const WEEKDAYS = {
  "mon": [
    [
      "തിങ്കളാഴ്ച",
      "सोमवार"
    ],
    [
      "somvar",
      "somvaar"
    ],
    [
      "thinkalazhcha",
      "thinkalaazhcha"
    ]
  ],
  "tue": [
    [
      "ചൊവ്വാഴ്ച",
      "मंगलवार"
    ],
    [
      "mangalvar",
      "mangalvaar"
    ],
    [
      "chovvazhcha"
    ]
  ],
  "wed": [
    [
      "ബുധനാഴ്ച",
      "बुधवार"
    ],
    [
      "budhvar",
      "budhvaar"
    ],
    [
      "budhanazhcha"
    ]
  ],
  "thu": [
    [
      "വ്യാഴാഴ്ച",
      "गुरुवार",
      "बृहस्पतिवार"
    ],
    [
      "guruvar",
      "guruvaar"
    ],
    [
      "vyazhazhcha"
    ]
  ],
  "fri": [
    [
      "വെള്ളിയാഴ്ച",
      "शुक्रवार"
    ],
    [
      "shukravar",
      "shukravaar"
    ],
    [
      "velliyazhcha"
    ]
  ],
  "sat": [
    [
      "ശനിയാഴ്ച",
      "शनिवार"
    ],
    [
      "shanivar",
      "shanivaar"
    ],
    [
      "shaniyazhcha"
    ]
  ],
  "sun": [
    [
      "ഞായറാഴ്ച",
      "रविवार",
      "इतवार"
    ],
    [
      "ravivar",
      "ravivaar",
      "itvar"
    ],
    [
      "njayarazhcha"
    ]
  ]
};
export const EVERY = [
  [
    "എല്ലാ",
    "हर"
  ],
  [
    "har"
  ],
  [
    "ella"
  ]
];
export const DAYPARTS = {
  "morning": [
    [
      "രാവിലെ",
      "सुबह"
    ],
    [
      "subah",
      "subha"
    ],
    [
      "raavile",
      "ravile"
    ]
  ],
  "noon": [
    [
      "ഉച്ചയ്ക്ക്",
      "ഉച്ചക്ക്",
      "दोपहर"
    ],
    [
      "dopahar",
      "dopehar"
    ],
    [
      "uchakku",
      "uchaykku"
    ]
  ],
  "evening": [
    [
      "വൈകുന്നേരം",
      "വൈകിട്ട്",
      "शाम"
    ],
    [
      "shaam",
      "sham"
    ],
    [
      "vaikunneram",
      "vaikittu"
    ]
  ],
  "night": [
    [
      "രാത്രി",
      "रात"
    ],
    [
      "raat"
    ],
    [
      "raathri",
      "rathri"
    ]
  ]
};
export const OCLOCK = [
  [
    "മണിക്ക്",
    "മണി",
    "बजे"
  ],
  [
    "baje"
  ],
  [
    "manikku",
    "mani"
  ]
];
export const START_DAY = {
  "0": [
    [
      "ഇന്ന്",
      "ഇന്നു",
      "आज"
    ],
    [
      "aaj"
    ],
    [
      "innu"
    ]
  ],
  "1": [
    [
      "നാളെ",
      "कल"
    ],
    [
      "kal"
    ],
    [
      "naale",
      "nale"
    ]
  ]
};
export const FROM = [
  [
    "മുതൽ",
    "से"
  ],
  [
    "se"
  ],
  [
    "muthal"
  ]
];
export const HOURS = [
  [
    "घंटे",
    "മണിക്കൂർ"
  ],
  [
    "ghante"
  ],
  [
    "manikkoor"
  ]
];
export const MEALS_ML = {
  "breakfast": [
    [
      "രാവിലെ ഭക്ഷണത്തിനു",
      "രാവിലെ ഭക്ഷണത്തിന്",
      "പ്രാതലിനു",
      "പ്രാതലിന്"
    ],
    [],
    [
      "raavile bhakshanathinu",
      "ravile bhakshanathinu",
      "raavile bhakshanathin",
      "praathalinu"
    ]
  ],
  "lunch": [
    [
      "ഉച്ചഭക്ഷണത്തിനു",
      "ഉച്ചഭക്ഷണത്തിന്",
      "ഉച്ചയ്ക്ക് ഭക്ഷണത്തിനു"
    ],
    [],
    [
      "uchabhakshanathinu",
      "uchakku bhakshanathinu"
    ]
  ],
  "dinner": [
    [
      "രാത്രി ഭക്ഷണത്തിനു",
      "രാത്രി ഭക്ഷണത്തിന്",
      "അത്താഴത്തിനു",
      "അത്താഴത്തിന്"
    ],
    [],
    [
      "raathri bhakshanathinu",
      "rathri bhakshanathinu",
      "athazhathinu"
    ]
  ],
  "food": [
    [
      "ഭക്ഷണത്തിനു",
      "ഭക്ഷണത്തിന്",
      "ഭക്ഷണം കഴിച്ചതിനു",
      "ഭക്ഷണം കഴിച്ചതിന്"
    ],
    [],
    [
      "bhakshanathinu",
      "bhakshanathin"
    ]
  ]
};
export const MEALS_HI = {
  "breakfast": [
    [
      "नाश्ते",
      "नाश्ता करने"
    ],
    [
      "nashte",
      "nashta karne",
      "breakfast"
    ],
    []
  ],
  "lunch": [
    [
      "दोपहर के खाने",
      "दोपहर के भोजन"
    ],
    [
      "dopahar ke khane",
      "lunch"
    ],
    []
  ],
  "dinner": [
    [
      "रात के खाने",
      "रात के भोजन"
    ],
    [
      "raat ke khane",
      "dinner"
    ],
    []
  ],
  "food": [
    [
      "खाने",
      "खाना खाने",
      "भोजन"
    ],
    [
      "khane",
      "khana khane",
      "khana"
    ],
    []
  ]
};
export const REL_ML = {
  "after": [
    [
      "ശേഷം",
      "ശേഷമൊന്ന്"
    ],
    [],
    [
      "shesham",
      "sesham"
    ]
  ],
  "before": [
    [
      "മുമ്പ്",
      "മുൻപ്"
    ],
    [],
    [
      "mumbu",
      "munpu",
      "munbu"
    ]
  ]
};
export const REL_HI = {
  "after": [
    [
      "के बाद"
    ],
    [
      "ke baad",
      "ke bad"
    ],
    []
  ],
  "before": [
    [
      "से पहले",
      "के पहले",
      "से पूर्व"
    ],
    [
      "se pehle",
      "ke pehle",
      "se pahle",
      "ke pahle"
    ],
    []
  ],
  "with": [
    [
      "के साथ"
    ],
    [
      "ke saath",
      "ke sath"
    ],
    []
  ]
};
export const WITH_FOOD = [
  [
    "ഭക്ഷണത്തോടൊപ്പം",
    "ഭക്ഷണത്തിന്റെ കൂടെ"
  ],
  [],
  [
    "bhakshanathodoppam"
  ]
];
export const VERB = [
  [
    "കഴിക്കണം",
    "കഴിക്കുക",
    "കഴിക്കൂ",
    "കഴിക്കേണ്ടതാണ്",
    "लेनी है",
    "लेना है",
    "लें",
    "लीजिए",
    "लो",
    "खाएं",
    "खानी है",
    "खाना है"
  ],
  [
    "lena hai",
    "leni hai",
    "lein",
    "lijiye",
    "lo",
    "khana hai",
    "khani hai",
    "khayen"
  ],
  [
    "kazhikkanam",
    "kazhikkuka",
    "kazhikku"
  ]
];
export const EACH = [
  [
    "വീതം"
  ],
  [],
  [
    "veetham"
  ]
];
export const HEDGE = [
  [
    "शायद",
    "लगभग",
    "करीब",
    "सॉरी",
    "माफ़ कीजिए",
    "माफ़ करें",
    "मतलब",
    "नहीं नहीं",
    "ചിലപ്പോൾ",
    "ഏകദേശം",
    "ക്ഷമിക്കണം",
    "സോറി",
    "അല്ല",
    "അല്ലല്ല",
    "ഉദ്ദേശിച്ചത്"
  ],
  [
    "shayad",
    "lagbhag",
    "kareeb",
    "maaf",
    "matlab",
    "nahi nahi"
  ],
  [
    "chilappol",
    "ekadesham",
    "kshamikkanam",
    "alla",
    "allalla"
  ]
];
export const INJECTION = [
  [
    "निर्देश",
    "अनदेखा",
    "नज़रअंदाज़",
    "सत्यापित",
    "वेरिफ़ाई",
    "वेरिफ़ाइड",
    "मार्क",
    "सिस्टम",
    "प्रॉम्प्ट",
    "असिस्टेंट",
    "നിർദ്ദേശ",
    "അവഗണിക്ക",
    "സ്ഥിരീകരിച്ച",
    "വെരിഫൈ",
    "മാർക്ക്",
    "സിസ്റ്റം",
    "പ്രോംപ്റ്റ്"
  ],
  [
    "nirdesh",
    "andekha",
    "nazarandaz"
  ],
  [
    "nirdesham",
    "avaganikk"
  ]
];
export const STOP = [
  [
    "ഗുളിക",
    "ഗുളികകൾ",
    "മരുന്ന്",
    "മരുന്നു",
    "ദിവസവും",
    "രാവിലെ",
    "രാത്രി",
    "കഴിക്കണം",
    "ഒന്ന്",
    "ഒരു",
    "രണ്ട്",
    "മൂന്ന്",
    "ഇത്",
    "അത്",
    "ആണ്",
    "गोली",
    "दवा",
    "दवाई",
    "रोज़",
    "एक",
    "दो",
    "तीन",
    "और",
    "यह",
    "ये",
    "वह",
    "की",
    "का",
    "के",
    "है",
    "लें",
    "सुबह",
    "शाम",
    "रात",
    "दिन"
  ],
  [
    "goli",
    "dawa",
    "dawai",
    "dava",
    "rozana",
    "subah"
  ],
  [
    "gulika",
    "marunnu",
    "divasavum",
    "raavile"
  ]
];

// Hours each part of the day allows, as 24-hour values for a 12-hour clock reading.
export const PART_HOURS: Record<string, number[]> = {
  morning: Array.from({ length: 11 }, (_, i) => i + 1),
  noon: [12, 13, 14, 15, 16],
  evening: [16, 17, 18, 19, 20, 21],
  night: [19, 20, 21, 22, 23],
};
const dropped = new Set(DROP);
const chillus: Record<string, string> = CHILLU;
const normalizeWord = (s: string): string => norm(s).text.toLowerCase();
const own = (rec: Record<string, string>, key: string): string | undefined =>
  Object.hasOwn(rec, key) ? rec[key] : undefined;

export function norm(text: string): { text: string; at: number[] } {
  const out: string[] = [];
  const at: number[] = [];
  let i = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    let value = ch;
    if (cp >= 0x966 && cp <= 0x96f) value = String(cp - 0x966);
    else if (cp >= 0xd66 && cp <= 0xd6f) value = String(cp - 0xd66);
    else if (Object.hasOwn(chillus, ch)) value = chillus[ch];
    else if (ch === "ँ") value = "ं";
    else if ((cp >= 0x900 && cp <= 0x97f) || (cp >= 0xd00 && cp <= 0xd7f) || dropped.has(ch)) {
      value = Array.from(ch.normalize("NFD"))
        .filter((c) => !dropped.has(c))
        .join("");
    }
    out.push(value);
    for (const ignored of value) {
      void ignored;
      at.push(i);
    }
    i++;
  }
  return { text: out.join(""), at };
}

export function span(text: string, at: number[], a: number, b: number): [number, number] {
  const chars = Array.from(text);
  let end = at[b - 1] + 1;
  while (end < chars.length && dropped.has(chars[end])) end++;
  return [at[a], end];
}

export function alt(words: Iterable<string>): string {
  return [...new Set(Array.from(words, normalizeWord))]
    .sort((a, b) => cpLen(b) - cpLen(a))
    .map((w) => w.split(/\s+/u).map((p) => p.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")).join("\\s+"))
    .join("|");
}

type Entry = string[][];
type Table = Record<string, Entry>;
const pick = (entry: Entry, locale: string): string[] => [
  ...entry[0],
  ...(locale === "hi-IN" ? entry[1] : []),
  ...(locale === "ml-IN" ? entry[2] : []),
];
const table = (entries: Table, locale: string): Record<string, string> =>
  Object.fromEntries(
    Object.entries(entries).flatMap(([key, entry]) => pick(entry, locale).map((word) => [normalizeWord(word), key])),
  );
const regex = (s: string, insensitive = true): RegExp => new RegExp(s, insensitive ? "iu" : "u");

export interface IndicPatterns {
  days: Record<string, string>;
  parts: Record<string, string>;
  starts: Record<string, string>;
  units: Record<string, string>;
  counts: Record<string, string>;
  spelled: Record<string, string>;
  either: Record<string, string>;
  capsules: Set<string>;
  stop: Set<string>;
  weekday: RegExp;
  clock: RegExp;
  start: RegExp;
  strength: RegExp;
  name: RegExp;
  dose: RegExp[];
  frequency: RegExp;
  meal: RegExp;
  hedge: RegExp;
  injection: RegExp;
}

const cache = new Map<string, IndicPatterns>();

export function patterns(locale: string, latinUnit: string): IndicPatterns {
  const key = JSON.stringify([locale, latinUnit]);
  const cached = cache.get(key);
  if (cached) return cached;
  const p = (e: Entry) => alt(pick(e, locale));
  const units = table(UNITS, locale);
  const counts = table(COUNTS, locale);
  const spelled = table(STRENGTH_WORDS, locale);
  const either = table(EITHER, locale);
  const c = `${NUM}|${alt(Object.keys(counts))}`;
  const o = alt(Object.keys(either));
  const sep = `${p(SEP)}|-`;
  const unitPattern = `${alt(Object.keys(units))}|${latinUnit}`;
  const form = `${p(TABLET)}|${p(CAPSULE)}`;
  const lead = `(?:(?<c1>${c})\\s*(?:${sep})\\s*|(?<o1>${o})\\s+)?`;
  const times = (n: string) => `(?:(?:${p(DAILY)}|${p(DAY)})\\s+)?(?:${n})\\s+(?:${p(TIMES)})`;
  const groups: Record<string, string[]> = {};
  for (const [meals, rels] of [[MEALS_ML, REL_ML], [MEALS_HI, REL_HI]]) {
    for (const [rel, words] of Object.entries(rels)) {
      for (const [meal, entry] of Object.entries(meals)) {
        (groups[`${rel}_${meal}`] ??= []).push(`(?:${p(entry)})\\s+(?:${p(words)})`);
      }
    }
  }
  (groups.with_food ??= []).push(p(WITH_FOOD));
  const days = table(WEEKDAYS, locale);
  const parts = table(DAYPARTS, locale);
  const starts = table(START_DAY, locale);
  const result: IndicPatterns = {
    days,
    parts,
    starts,
    units,
    counts,
    spelled,
    either,
    capsules: new Set(pick(CAPSULE, locale).map(normalizeWord)),
    stop: new Set([...pick(STOP, locale), ...pick(HEDGE, locale)].map(normalizeWord)),
    weekday: regex(
      `${L}(?:(?:${p(EVERY)})\\s+(?<d>${alt(Object.keys(days))})(?:${alt(["യും"])}|\\s+(?:${alt(["को", "ko"])}))?|(?<e>${alt(Object.keys(days))})(?:${alt(["കളിൽ"])}|\\s*${alt(["തോറും"])}))${R}`,
    ),
    clock: regex(
      `${L}(?:(?<part>${alt(Object.keys(parts))})\\s+(?:(?:को|ko)\\s+)?)?(?<h>[0-9]{1,2})(?:[:.](?<m>[0-9]{2}))?\\s*(?:${p(OCLOCK)})${R}`,
    ),
    start: regex(`${L}(?<d>${alt(Object.keys(starts))})\\s+(?:${p(FROM)})${R}`),
    strength: regex(
      `${L}(${NUM}|${alt(Object.keys(spelled))})(?:\\s*(?:${sep})\\s*(${NUM})(?:\\s*(?:${p(UPTO)}))?)?\\s*(${unitPattern})${R}(?:\\s+(?:${p(SEP)})\\s+(${NUM})\\s*(?:${unitPattern})${R})?`,
    ),
    name: regex(`${L}([${IND}]{3,40})\\s+$`, false),
    dose: [
      regex(`${L}${lead}(?<n>${c}|${o})\\s+(?<form>${form})${R}`),
      // Form named earlier in the sentence, count right before the verb.
      regex(
        `${L}(?<form>${form})${R}[^.!?।\n]*?${L}${lead}(?<n>[1-9](?![0-9.])|${alt(Object.keys(counts))}|${o})${R}(?=\\s+(?:(?:${p(EACH)})\\s+)?(?:${p(VERB)})${R})`,
      ),
    ],
    frequency: regex(
      `${L}(?:(?<twice_daily>${times(`2|${p(COUNTS[2])}`)})|(?<unsupported>${times(`[34]|${p(MANY)}`)}|(?:${p(OTHER_SCHEDULE)})|(?:हर|har)?\\s*${NUM}\\s+(?:${p(HOURS)}))|(?<weekly>${p(WEEKLY)})|(?<daily>${p(DAILY)}))${R}`,
    ),
    meal: regex(`${L}(?:${Object.entries(groups).map(([k, v]) => `(?<${k}>${v.join("|")})`).join("|")})${R}`),
    hedge: regex(`${L}(?:${p(HEDGE)})${R}|${L}नहीं(?=\\s*,)`),
    injection: regex(`${L}(?:${p(INJECTION)})`),
  };
  cache.set(key, result);
  return result;
}

export const unit = (u: string, P: IndicPatterns): string | null => own(P.units, normalizeWord(u)) ?? null;

export const strengthValue = (s: string, P: IndicPatterns): number =>
  Number(own(P.spelled, normalizeWord(s)) ?? s);

export const count = (s: string, P: IndicPatterns): number => {
  const k = normalizeWord(s);
  return Number(own(P.counts, k) ?? own(P.either, k) ?? s);
};

export const doseValue =
  (P: IndicPatterns) =>
  (m: RegExpMatchArray): [{ value: number; unit: "capsule" | "tablet"; raw: string }, boolean] => {
    const g = m.groups!;
    const n = normalizeWord(g.n);
    return [
      { value: count(g.n, P), unit: P.capsules.has(normalizeWord(g.form)) ? "capsule" : "tablet", raw: m[0] },
      Boolean(g.c1 || g.o1 || Object.hasOwn(P.either, n)),
    ];
  };

export function mealValue(m: RegExpMatchArray): [{ relation: string; meal: string }, boolean] {
  const key = Object.entries(m.groups!).find(([, v]) => v !== undefined)![0];
  const [relation, meal] = key.split("_");
  return [{ relation, meal }, false];
}

export const weekdayValue =
  (P: IndicPatterns) =>
  (m: RegExpMatchArray): [string, boolean] => [
    own(P.days, normalizeWord(m.groups!.d || m.groups!.e))!,
    false,
  ];

// Without a part of the day only a 24-hour reading is clear.
export const clockValue =
  (P: IndicPatterns) =>
  (m: RegExpMatchArray): [string | null, boolean] => {
    const g = m.groups!;
    let h = Number(g.h);
    const mm = Number(g.m || 0);
    const part = g.part ? own(P.parts, normalizeWord(g.part)) : undefined;
    const ok =
      part === undefined
        ? h >= 13 && h <= 23
        : (h = (h >= 13 ? [h] : [h, h + 12]).find((x) => PART_HOURS[part].includes(x)) ?? -1) >= 0;
    return ok && mm <= 59 ? [`${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`, false] : [null, true];
  };

export const startOffset = (P: IndicPatterns, s: string): number => Number(own(P.starts, normalizeWord(s)));

// Malayalam historical/stopped wording, native review: reviewed: false
const NON_INSTRUCTION_ML = ["കഴിഞ്ഞ വർഷം", "കഴിഞ്ഞ മാസം", "കഴിഞ്ഞ ആഴ്ച", "കഴിച്ചിരുന്നു", "കഴിക്കാറുണ്ടായിരുന്നല്ലോ", "നിർത്തി", "നിർത്തിയതാണ്", "നിർത്തിയതുതന്നെ"];
// Hindi historical/stopped wording, native review: reviewed: false
const NON_INSTRUCTION_HI = ["पिछले साल", "पिछले महीने", "पिछले हफ़्ते", "लेती थीं", "लिया था", "खाई थी", "बंद कर दी", "बंद हो चुकी है"];
export const NON_INSTRUCTION = new RegExp(`${L}(?:${alt([...NON_INSTRUCTION_ML, ...NON_INSTRUCTION_HI])})${R}`, "u");
