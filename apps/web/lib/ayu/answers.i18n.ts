// Malayalam and Hindi answer wording: pending review by @nidheerakesh.
//
// Every Malayalam and Hindi string Ask Ayu produces (#32) lives here; the
// review table is docs/ayu-answers-ml-hi.md. English stays in answer.ts and
// AskAyu.tsx. Stored values (medicine names, strengths, doses, units, clock
// times, places, quotes, the profile name) are passed in and never translated.
// Frequency, weekday and meal words reuse the approved #18 readback templates.
import type { MedicationPlan } from "@/lib/db/plans";
import type { LocaleCode } from "@/lib/db/profiles";
import type { DoseState } from "@/lib/plan/occurrences";
import { TEMPLATES } from "@/lib/plan/readback";
import { URGENT_DISCLAIMER, URGENT_MESSAGE } from "@/lib/plan/urgent";

export type AnswerLocale = LocaleCode;
type Meal = NonNullable<MedicationPlan["mealTiming"]>;
type Freq = NonNullable<MedicationPlan["frequency"]>;
type Day = NonNullable<MedicationPlan["weekday"]>;

export type Words = {
  stop: string;
  date: (d: string) => string;
  state: Record<DoseState, string>;
  snoozedUntil: (t: string) => string;
  at: (t: string) => string;
  reminder: (m: Meal | null, t: string) => string;
  noneToday: (name: string) => string;
  todayHead: (n: number, name: string) => string;
  listOnScreen: string;
  noFollowUp: (name: string) => string;
  followUpHead: (name: string, date: string) => string;
  time: (t: string) => string;
  noTime: string;
  place: (f: string) => string;
  noPlace: string;
  confirmed: string;
  notConfirmed: string;
  sourceGone: string;
  sourceOn: (d: string) => string;
  sourceApplied: (d: string) => string;
  doctorWords: (q: string) => string;
  noQuote: string;
  keptLabel: (date: string, time: string) => string;
  statedLabel: (date: string) => string;
  appliedLabel: (date: string) => string;
  medicineTitle: (m: string) => string;
  followUpTitle: (date: string) => string;
  measurementTitle: (metric: string) => string;
  freq: (f: Freq | null) => string | null;
  day: (d: Day | null) => string | null;
  meal: (m: Meal | null) => string | null;
  noUnit: string;
  appliedHead: (date: string, name: string) => string;
  keptHead: (label: string, name: string) => string;
  notKept: string;
  unreadable: string;
  verifiedCount: (n: number) => string;
  noneVerified: string;
  heardCount: (n: number) => string;
  noHeard: string;
  quoted: string;
  heardLabel: string;
  detailsOnScreen: string;
  noConsultation: (name: string) => string;
  chooseLead: (name: string, n: number) => string;
  retryLead: string;
  which: string;
  mostRecent: string;
  tapHint: string;
  doseChange: string;
  clinical: string;
  outOfScope: string;
  rephrase: string;
  gone: string;
};

// Long dates for Malayalam and Hindi with Latin digits, e.g. "2026, ഡിസംബർ 14, തിങ്കളാഴ്‌ച" and "सोमवार, 14 दिसंबर 2026".
const longDate = (locale: string) => (d: string) =>
  new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC", numberingSystem: "latn" }).format(
    new Date(`${d}T00:00:00Z`),
  );

const q = (xs: readonly string[]) => xs.map((x) => `"${x}"`);

const ML_RB = TEMPLATES["ml-IN"];
const ML_Q = q(["ഇന്ന് ഏതൊക്കെ മരുന്ന് കഴിക്കണം?", "അടുത്ത അപ്പോയിന്റ്മെന്റ് എപ്പോഴാണ്?", "ഡോക്ടർ എന്താണ് പറഞ്ഞത്?"]);

export const ML: Words = {
  stop: ".",
  date: longDate("ml-IN"),
  state: {
    upcoming: "വരാനുണ്ട്",
    due: "ഇപ്പോൾ കഴിക്കേണ്ട സമയം",
    snoozed: "മാറ്റിവച്ചു",
    not_reported: "രേഖപ്പെടുത്തിയിട്ടില്ല",
    taken: "കഴിച്ചതായി രേഖപ്പെടുത്തി",
    skipped: "ഒഴിവാക്കിയതായി രേഖപ്പെടുത്തി",
  },
  snoozedUntil: (t) => `${t} വരെ മാറ്റിവച്ചു`,
  at: (t) => `${t}-ന്`,
  reminder: (m, t) => `${m ? `${ML_RB.meal(m)}, ` : ""}ഓർമ്മപ്പെടുത്തൽ ${t}-ന്`,
  noneToday: (name) => `${name}: സ്ഥിരീകരിച്ച കെയർ പ്ലാനിൽ ഇന്ന് ഡോസുകളൊന്നുമില്ല.`,
  todayHead: (n, name) => (n === 1 ? `${name}: ഇന്ന് ഒരു ഡോസ്.` : `${name}: ഇന്ന് ${n} ഡോസുകൾ.`),
  listOnScreen: "പട്ടിക സ്ക്രീനിൽ ഉണ്ട്.",
  noFollowUp: (name) => `${name}: അടുത്ത ഫോളോ-അപ്പ് ഒന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.`,
  followUpHead: (name, date) => `${name}: അടുത്ത ഫോളോ-അപ്പ് ${date}.`,
  time: (t) => `സമയം ${t}`,
  noTime: "സമയം നൽകിയിട്ടില്ല",
  place: (f) => `സ്ഥലം: ${f}`,
  noPlace: "സ്ഥലം നൽകിയിട്ടില്ല",
  confirmed: "ബുക്കിംഗ് സ്ഥിരീകരിച്ചതായി രേഖയിലുണ്ട്.",
  notConfirmed: "ഇതൊരു ഓർമ്മപ്പെടുത്തലാണ്. ബുക്കിംഗ് സ്ഥിരീകരിച്ചിട്ടില്ല.",
  sourceGone: "ഉറവിടം: ഈ ഉപകരണത്തിൽ ഇപ്പോൾ ഇല്ലാത്ത ഒരു കൺസൾട്ടേഷൻ.",
  sourceOn: (d) => `ഉറവിടം: കൺസൾട്ടേഷൻ, ${d}.`,
  sourceApplied: (d) => `ഉറവിടം: ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിക്കാത്ത ഒരു കൺസൾട്ടേഷൻ (നിർദ്ദേശങ്ങൾ ചേർത്തത് ${d}).`,
  doctorWords: (x) => `ഡോക്ടറുടെ വാക്കുകൾ: ${x}`,
  noQuote: "ഉദ്ധരണി ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
  keptLabel: (date, time) => `${date}, ${time}`,
  statedLabel: (date) => `${date} (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല)`,
  appliedLabel: (date) => `നിർദ്ദേശങ്ങൾ ചേർത്തത് ${date} (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല)`,
  medicineTitle: (m) => `മരുന്ന്: ${m}`,
  followUpTitle: (date) => `ഫോളോ-അപ്പ്: ${date}`,
  measurementTitle: (metric) => `അളക്കേണ്ടത്: ${metric}`,
  freq: (f) => (f ? ML_RB.freq[f] : null),
  day: (d) => (d ? ML_RB.day[d] : null),
  meal: (m) => (m ? ML_RB.meal(m) : null),
  noUnit: "യൂണിറ്റോ ലക്ഷ്യമോ നൽകിയിട്ടില്ല.",
  appliedHead: (date, name) => `${name}: കൺസൾട്ടേഷൻ, നിർദ്ദേശങ്ങൾ ചേർത്തത് ${date}.`,
  keptHead: (label, name) => `${name}: കൺസൾട്ടേഷൻ, ${label}.`,
  notKept: "ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല. സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളും അവയുടെ ഉദ്ധരണികളും മാത്രമാണ് സേവ് ചെയ്തത്.",
  unreadable: "ഈ ഉപകരണത്തിൽ ട്രാൻസ്ക്രിപ്റ്റ് വായിക്കാൻ കഴിഞ്ഞില്ല.",
  verifiedCount: (n) => `സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ: ${n}.`,
  noneVerified: "ഈ കൺസൾട്ടേഷനിൽ നിന്ന് സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളൊന്നും സേവ് ചെയ്തിട്ടില്ല.",
  heardCount: (n) => `ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത്: ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത ${n} ${n === 1 ? "വരി" : "വരികൾ"}.`,
  noHeard: "ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത വരികളൊന്നുമില്ല.",
  quoted: "ഉദ്ധരണി:",
  heardLabel: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത്:",
  detailsOnScreen: "വിശദാംശങ്ങൾ സ്ക്രീനിൽ ഉണ്ട്.",
  noConsultation: (name) => `${name}: കൺസൾട്ടേഷനുകളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.`,
  chooseLead: (name, n) => `${name}: ${n} കൺസൾട്ടേഷനുകൾ ഉണ്ട്.`,
  retryLead: "അത് ഒരു കൺസൾട്ടേഷനുമായും ചേരുന്നില്ല.",
  which: "ഏതാണ് വേണ്ടത്?",
  mostRecent: ", ഏറ്റവും പുതിയത്",
  tapHint: "ഒന്നിൽ തൊടുക, അല്ലെങ്കിൽ അതിന്റെ നമ്പറോ തീയതിയോ പറയുക.",
  doseChange:
    "സ്ഥിരീകരിച്ച കെയർ പ്ലാൻ എനിക്ക് വായിക്കാം. പക്ഷേ ഡോസ് മാറ്റാനോ മരുന്ന് നിർത്താനോ എനിക്ക് കഴിയില്ല. മാറ്റം വരുത്താൻ ഡോക്ടറും സ്ഥിരീകരിച്ച കുറിപ്പടിയും വേണം. ദയവായി ഡോക്ടറെയോ ഫാർമസിസ്റ്റിനെയോ ബന്ധപ്പെടുക. ഒന്നും മാറ്റിയിട്ടില്ല.",
  clinical: "എനിക്ക് വൈദ്യോപദേശം നൽകാൻ കഴിയില്ല. ദയവായി ഡോക്ടറോടോ ഫാർമസിസ്റ്റിനോടോ ചോദിക്കുക. ഒന്നും മാറ്റിയിട്ടില്ല.",
  outOfScope: "അത് ഇപ്പോൾ ശബ്ദത്തിലൂടെ ചെയ്യാൻ കഴിയില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. ഒരു ഡോസ് രേഖപ്പെടുത്താനോ മാറ്റിവയ്ക്കാനോ ഇന്നത്തെ ഡോസുകളിലെ ബട്ടണുകൾ ഉപയോഗിക്കുക.",
  rephrase: `ക്ഷമിക്കണം, എനിക്ക് അത് മനസ്സിലായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. ഇങ്ങനെ ചോദിക്കാം: ${ML_Q[0]}, ${ML_Q[1]} അല്ലെങ്കിൽ ${ML_Q[2]}`,
  gone: "ആ കൺസൾട്ടേഷൻ ഇപ്പോൾ ഈ ഉപകരണത്തിൽ ഇല്ല. ഒന്നും മാറ്റിയിട്ടില്ല.",
};

const HI_RB = TEMPLATES["hi-IN"];
const HI_Q = q(["आज कौन सी दवा लेनी है?", "अगली अपॉइंटमेंट कब है?", "डॉक्टर ने क्या कहा?"]);

export const HI: Words = {
  stop: "।",
  date: longDate("hi-IN"),
  state: {
    upcoming: "आने वाली",
    due: "अभी लेनी है",
    snoozed: "टाली गई",
    not_reported: "दर्ज नहीं की गई",
    taken: "लेना दर्ज है",
    skipped: "छोड़ना दर्ज है",
  },
  snoozedUntil: (t) => `${t} तक टाली गई`,
  at: (t) => `${t} बजे`,
  reminder: (m, t) => `${m ? `${HI_RB.meal(m)}, ` : ""}रिमाइंडर ${t} बजे`,
  noneToday: (name) => `सत्यापित केयर प्लान में आज ${name} के लिए कोई खुराक नहीं है।`,
  todayHead: (n, name) => (n === 1 ? `आज ${name} के लिए एक खुराक।` : `आज ${name} के लिए ${n} खुराकें।`),
  listOnScreen: "सूची स्क्रीन पर है।",
  noFollowUp: (name) => `${name} के लिए कोई आने वाला फॉलो-अप दर्ज नहीं है।`,
  followUpHead: (name, date) => `${name} का अगला फॉलो-अप: ${date}।`,
  time: (t) => `समय ${t}`,
  noTime: "समय नहीं बताया गया",
  place: (f) => `जगह: ${f}`,
  noPlace: "जगह नहीं बताई गई",
  confirmed: "रिकॉर्ड में बुकिंग पक्की दर्ज है।",
  notConfirmed: "यह एक रिमाइंडर है। बुकिंग पक्की नहीं है।",
  sourceGone: "स्रोत: ऐसा परामर्श जो अब इस डिवाइस पर नहीं है।",
  sourceOn: (d) => `स्रोत: ${d} का परामर्श।`,
  sourceApplied: (d) => `स्रोत: ऐसा परामर्श जिसकी ट्रांसक्रिप्ट नहीं रखी गई (निर्देश ${d} को जोड़े गए)।`,
  doctorWords: (x) => `डॉक्टर के शब्द: ${x}`,
  noQuote: "कोई उद्धरण सेव नहीं हुआ।",
  keptLabel: (date, time) => `${date}, ${time}`,
  statedLabel: (date) => `${date} (ट्रांसक्रिप्ट नहीं रखी गई)`,
  appliedLabel: (date) => `निर्देश ${date} को जोड़े गए (ट्रांसक्रिप्ट नहीं रखी गई)`,
  medicineTitle: (m) => `दवा: ${m}`,
  followUpTitle: (date) => `फॉलो-अप: ${date}`,
  measurementTitle: (metric) => `माप: ${metric}`,
  freq: (f) => (f ? HI_RB.freq[f] : null),
  day: (d) => (d ? HI_RB.day[d] : null),
  meal: (m) => (m ? HI_RB.meal(m) : null),
  noUnit: "कोई इकाई या लक्ष्य नहीं बताया गया।",
  appliedHead: (date, name) => `${name} का एक परामर्श, जिसके निर्देश ${date} को जोड़े गए।`,
  keptHead: (label, name) => `${name} का परामर्श, ${label}।`,
  notKept: "ट्रांसक्रिप्ट नहीं रखी गई। केवल सत्यापित निर्देश और उनके उद्धृत शब्द सेव किए गए।",
  unreadable: "इस डिवाइस पर ट्रांसक्रिप्ट पढ़ी नहीं जा सकी।",
  verifiedCount: (n) => `सत्यापित निर्देश: ${n}।`,
  noneVerified: "इस परामर्श से कोई सत्यापित निर्देश सेव नहीं हुआ।",
  heardCount: (n) => `ट्रांसक्रिप्ट से, सत्यापित नहीं: डॉक्टर के नाम से चिह्नित ${n} ${n === 1 ? "पंक्ति" : "पंक्तियाँ"}।`,
  noHeard: "डॉक्टर के नाम से चिह्नित कोई पंक्ति नहीं है।",
  quoted: "उद्धरण:",
  heardLabel: "ट्रांसक्रिप्ट से, सत्यापित नहीं:",
  detailsOnScreen: "पूरी जानकारी स्क्रीन पर है।",
  noConsultation: (name) => `${name} का कोई परामर्श दर्ज नहीं है।`,
  chooseLead: (name, n) => `${name} के ${n} परामर्श दर्ज हैं।`,
  retryLead: "यह किसी एक परामर्श से मेल नहीं खाया।",
  which: "कौन सा?",
  mostRecent: ", सबसे हाल का",
  tapHint: "किसी एक पर टैप करें, या उसका नंबर या तारीख बोलें।",
  doseChange:
    "सत्यापित केयर प्लान यहाँ पढ़ा जा सकता है, लेकिन यहाँ से खुराक बदली नहीं जा सकती और दवा बंद नहीं की जा सकती। बदलाव के लिए आपके डॉक्टर और सत्यापित पर्चे की ज़रूरत है। कृपया अपने डॉक्टर या फार्मासिस्ट से संपर्क करें। कुछ भी नहीं बदला गया।",
  clinical: "चिकित्सा सलाह देना मेरे लिए संभव नहीं है। कृपया अपने डॉक्टर या फार्मासिस्ट से पूछें। कुछ भी नहीं बदला गया।",
  outOfScope: "यह अभी आवाज़ से नहीं हो सकता। कुछ भी नहीं बदला गया। खुराक दर्ज करने या टालने के लिए आज की खुराकों वाले बटन इस्तेमाल करें।",
  rephrase: `माफ़ कीजिए, यह समझ नहीं आया। कुछ भी नहीं बदला गया। आप पूछ सकते हैं: ${HI_Q[0]}, ${HI_Q[1]} या ${HI_Q[2]}`,
  gone: "वह परामर्श अब इस डिवाइस पर नहीं है। कुछ भी नहीं बदला गया।",
};

// Labels around the answer in the Ask Ayu panel, and the urgent help text.
export type PanelWords = {
  verifiedHeading: string;
  noneSaved: string;
  heardHeading: string;
  heardHint: string;
  more: (n: number) => string;
  mostRecent: string;
  offline: string;
  urgentMessage: string;
  urgentCall: string;
  urgentDisclaimer: string;
  nothingSaved: string;
  back: string;
};

export const PANEL: Record<AnswerLocale, PanelWords> = {
  "en-IN": {
    verifiedHeading: "Verified instructions",
    noneSaved: "None were saved from this consultation.",
    heardHeading: "From the transcript, not verified",
    heardHint: "Exact words from lines labeled as the doctor. They were not checked against a prescription.",
    more: (n) => `${n} more doctor line${n === 1 ? " is" : "s are"} in the transcript.`,
    mostRecent: "Most recent",
    offline: "The Sva server could not be reached, so Sva answered on this device with the same basic rules.",
    urgentMessage: URGENT_MESSAGE,
    urgentCall: "Call 112",
    urgentDisclaimer: URGENT_DISCLAIMER,
    nothingSaved: "Nothing was saved.",
    back: "Back",
  },
  "ml-IN": {
    verifiedHeading: "സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ",
    noneSaved: "ഈ കൺസൾട്ടേഷനിൽ നിന്ന് ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    heardHeading: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിക്കാത്തത്",
    heardHint: "ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത വരികളിലെ അതേ വാക്കുകൾ. ഇവ കുറിപ്പടിയുമായി ഒത്തുനോക്കിയിട്ടില്ല.",
    more: (n) => `ഡോക്ടറുടെ ${n} ${n === 1 ? "വരി" : "വരികൾ"} കൂടി ട്രാൻസ്ക്രിപ്റ്റിൽ ഉണ്ട്.`,
    mostRecent: "ഏറ്റവും പുതിയത്",
    offline: "സ്വ സെർവറിൽ എത്താൻ കഴിഞ്ഞില്ല. അതിനാൽ ഇതേ അടിസ്ഥാന നിയമങ്ങൾ ഉപയോഗിച്ച് ഈ ഉപകരണത്തിൽ തന്നെ മറുപടി നൽകി.",
    urgentMessage: "ഇത് ഒരു അടിയന്തര സാഹചര്യമാകാം. ഉടൻ അടിയന്തര വൈദ്യസഹായം തേടുക. ഇന്ത്യയിൽ 112-ൽ വിളിക്കുക.",
    urgentCall: "112-ൽ വിളിക്കുക",
    urgentDisclaimer: "ഇത് രോഗനിർണയമല്ല. സ്വ നിങ്ങളെ നിരീക്ഷിക്കുന്നില്ല.",
    nothingSaved: "ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    back: "തിരികെ",
  },
  "hi-IN": {
    verifiedHeading: "सत्यापित निर्देश",
    noneSaved: "इस परामर्श से कुछ भी सेव नहीं हुआ।",
    heardHeading: "ट्रांसक्रिप्ट से, सत्यापित नहीं",
    heardHint: "डॉक्टर के नाम से चिह्नित पंक्तियों के हूबहू शब्द। इन्हें पर्चे से मिलाकर नहीं देखा गया।",
    more: (n) => `ट्रांसक्रिप्ट में डॉक्टर की ${n} और ${n === 1 ? "पंक्ति है" : "पंक्तियाँ हैं"}।`,
    mostRecent: "सबसे हाल का",
    offline: "स्व सर्वर से संपर्क नहीं हो सका, इसलिए स्व ने इन्हीं बुनियादी नियमों से इसी डिवाइस पर जवाब दिया।",
    urgentMessage: "यह आपातकाल हो सकता है। तुरंत आपातकालीन चिकित्सा सहायता लें। भारत में 112 पर कॉल करें।",
    urgentCall: "112 पर कॉल करें",
    urgentDisclaimer: "यह निदान नहीं है और स्व आपकी निगरानी नहीं करता।",
    nothingSaved: "कुछ भी सेव नहीं हुआ।",
    back: "वापस",
  },
};
