import type { FeatureCatalog } from "../../types";
import type { K } from "../en/receipt";

export const ml: FeatureCatalog<K>["ml"] = {
  "receipt.title": { text: "പരിശോധന", reviewed: false },
  "receipt.common.selectInParagraph": {
    text: "മുകളിലുള്ള പകർപ്പിലെ ഒരു ഖണ്ഡികയ്ക്കുള്ളിലെ വാക്കുകൾ തിരഞ്ഞെടുത്ത ശേഷം ബട്ടൺ വീണ്ടും അമർത്തുക.",
    reviewed: false,
  },
  "receipt.common.suggestUnavailable": {
    text: "ഇപ്പോൾ നിർദ്ദേശങ്ങൾ ലഭ്യമല്ല.",
    reviewed: false,
  },
  "receipt.common.selectYourself": {
    text: "{error} ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകൾ നിങ്ങൾ തന്നെ തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "receipt.common.useWords": {
    text: "തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: false,
  },
  "receipt.common.remove": { text: "നീക്കുക", reviewed: false },
  "receipt.common.useWordsFor": {
    text: "{label} എന്നതിന് തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: false,
  },
  "receipt.common.removeWordsFor": {
    text: "{label} എന്നതിനുള്ള വാക്കുകൾ നീക്കുക",
    reviewed: false,
  },
  "receipt.common.notSpecified": {
    text: "വ്യക്തമാക്കിയിട്ടില്ല",
    reviewed: false,
  },
  "receipt.common.notSaid": { text: "പറഞ്ഞിട്ടില്ല", reviewed: false },
  "receipt.common.revision": {
    text: "പതിപ്പ് {rev} · {speaker}",
    reviewed: false,
  },
  "receipt.common.checkEachField": {
    text: "ഓരോ വിവരവും പരിശോധിക്കുക",
    reviewed: false,
  },
  "receipt.common.confirmSpeaker": {
    text: "സൂക്ഷിക്കുന്നതിന് മുമ്പ് ഇത് ആരാണ് പറഞ്ഞതെന്ന് ഉറപ്പാക്കുക",
    reviewed: true,
  },
  "receipt.common.couldntSave": {
    text: "സൂക്ഷിക്കാനായില്ല. ഒന്നും ചേർത്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.common.alreadySaved": {
    text: "ഇത് പരിചരണ പദ്ധതിയിൽ ഇതിനകം ഉണ്ട്. വീണ്ടും ചേർത്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.common.openTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കുക",
    reviewed: false,
  },
  "receipt.common.reading": { text: "ട്രാൻസ്ക്രിപ്റ്റ് വായിക്കുന്നു", reviewed: false },
  "receipt.common.suggest": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിക്കുക",
    reviewed: false,
  },
  "receipt.common.careReceipt": { text: "പരിചരണ രസീത്", reviewed: false },
  "receipt.common.labelValue": { text: "{label}: {value}", reviewed: false },
  "receipt.common.chooseHowConfirm": {
    text: "ഇത് എങ്ങനെയാണ് ഉറപ്പാക്കിയതെന്ന് തിരഞ്ഞെടുക്കുക, ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.common.dropped": {
    one: "ട്രാൻസ്ക്രിപ്റ്റിന്റെ ഈ പതിപ്പുമായി ഉദ്ധരിച്ച വാക്കുകൾ യോജിക്കാത്തതിനാൽ 1 നിർദ്ദേശം ഒഴിവാക്കി.",
    other:
      "ട്രാൻസ്ക്രിപ്റ്റിന്റെ ഈ പതിപ്പുമായി ഉദ്ധരിച്ച വാക്കുകൾ യോജിക്കാത്തതിനാൽ {count} നിർദ്ദേശങ്ങൾ ഒഴിവാക്കി.",
    reviewed: false,
  },
  "receipt.common.unused": {
    one: "ഖണ്ഡിക {list} യിലെ ചില വാക്കുകൾ നിർദ്ദേശങ്ങൾക്ക് ഉപയോഗിച്ചില്ല (പിന്തുണയ്ക്കുന്ന നിർദ്ദേശമല്ല, അല്ലെങ്കിൽ ആപ്പിനോട് പറഞ്ഞ വാചകം). അത് നിങ്ങൾ തന്നെ വായിക്കുക.",
    other:
      "ഖണ്ഡികകൾ {list} യിലെ ചില വാക്കുകൾ നിർദ്ദേശങ്ങൾക്ക് ഉപയോഗിച്ചില്ല (പിന്തുണയ്ക്കുന്ന നിർദ്ദേശമല്ല, അല്ലെങ്കിൽ ആപ്പിനോട് പറഞ്ഞ വാചകം). അവ നിങ്ങൾ തന്നെ വായിക്കുക.",
    reviewed: false,
  },
  "receipt.method.legendVerify": {
    text: "ഇത് എങ്ങനെ സ്ഥിരീകരിച്ചു?",
    reviewed: true,
  },
  "receipt.method.legendConfirm": {
    text: "ഇത് എങ്ങനെ ഉറപ്പാക്കി?",
    reviewed: true,
  },
  "receipt.method.prescriptionShort": {
    text: "എഴുതിയ കുറിപ്പടിയുമായി ഒത്തുനോക്കി",
    reviewed: true,
  },
  "receipt.method.prescriptionLong": {
    text: "എഴുതിയ കുറിപ്പടിയുമായി ഞാൻ ഒത്തുനോക്കി.",
    reviewed: true,
  },
  "receipt.method.clinician": {
    text: "ചികിത്സകൻ എന്നോടൊപ്പം ഇത് ഉറപ്പാക്കി.",
    reviewed: true,
  },
  "receipt.state.savedInVisits": {
    text: "സന്ദർശനങ്ങളിൽ സൂക്ഷിച്ചു",
    reviewed: true,
  },
  "receipt.state.readyToSave": {
    text: "സ്ഥിരീകരിച്ചു · സൂക്ഷിക്കാം",
    reviewed: true,
  },
  "receipt.state.needsConfirmation": {
    text: "ഉറപ്പാക്കണം",
    reviewed: true,
  },
  "receipt.state.needsVerification": {
    text: "സ്ഥിരീകരണം ആവശ്യമാണ്",
    reviewed: true,
  },
  "receipt.field.name": { text: "മരുന്നിന്റെ പേര്", reviewed: false },
  "receipt.field.strength": { text: "ശക്തി", reviewed: false },
  "receipt.field.dose": { text: "ഡോസ്", reviewed: false },
  "receipt.field.frequency": { text: "എത്ര തവണ", reviewed: false },
  "receipt.field.frequencyShort": { text: "ആവൃത്തി", reviewed: false },
  "receipt.field.weekday": { text: "ആഴ്ചയിലെ ദിവസം", reviewed: false },
  "receipt.field.mealTiming": { text: "ഭക്ഷണവുമായുള്ള സമയം", reviewed: false },
  "receipt.field.explicitTimes": { text: "സമയങ്ങൾ", reviewed: false },
  "receipt.field.startDate": { text: "തുടങ്ങുന്ന തീയതി", reviewed: false },
  "receipt.field.fuDate": { text: "തീയതി", reviewed: false },
  "receipt.field.fuTime": { text: "സമയം", reviewed: false },
  "receipt.field.fuFacility": { text: "സ്ഥലം", reviewed: false },
  "receipt.field.msMetric": { text: "എന്താണ് അളക്കേണ്ടത്", reviewed: false },
  "receipt.field.msTiming": { text: "എപ്പോൾ", reviewed: false },
  "receipt.missing.name": { text: "മരുന്നിന്റെ പേര്", reviewed: false },
  "receipt.missing.dose": { text: "ഡോസ്", reviewed: false },
  "receipt.missing.frequency": { text: "എത്ര തവണ", reviewed: false },
  "receipt.missing.weekday": { text: "ആഴ്ചയിലെ ദിവസം", reviewed: false },
  "receipt.missing.timing": { text: "സമയം", reviewed: false },
  "receipt.block.selectWords": {
    text: "{field}: ഇത് പറയുന്ന വാക്കുകൾ ട്രാൻസ്‌ക്രിപ്റ്റിൽ നിന്ന് തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.block.doctorVerify": {
    text: "നിങ്ങൾ തിരഞ്ഞെടുത്ത ഖണ്ഡികകൾ ട്രാൻസ്‌ക്രിപ്റ്റിൽ ഡോക്ടർ എന്ന് ലേബൽ ചെയ്യുക. ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ മാത്രമേ സ്ഥിരീകരിക്കാനാകൂ.",
    reviewed: true,
  },
  "receipt.block.doctorConfirm": {
    text: "നിങ്ങൾ തിരഞ്ഞെടുത്ത ഖണ്ഡികകൾ ട്രാൻസ്‌ക്രിപ്റ്റിൽ ഡോക്ടർ എന്ന് ലേബൽ ചെയ്യുക. ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ മാത്രമേ ഉറപ്പാക്കാനാകൂ.",
    reviewed: true,
  },
  "receipt.block.keepLimit": {
    text: "ഓരോ വിവരവും 200 അക്ഷരങ്ങളിൽ താഴെ നിലനിർത്തുക.",
    reviewed: true,
  },
  "receipt.explain.attested": {
    text: "'വ്യക്തമാക്കിയിട്ടില്ല' എന്ന് അടയാളപ്പെടുത്തിയവ ഉൾപ്പെടെ ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.medMissing": {
    text: "മരുന്നിന്റെ പേര്, ഡോസ്, എത്ര തവണ എന്നിവ ആവശ്യമാണ്. ആഴ്ചയിലൊരിക്കലുള്ള മരുന്നിന് ദിവസവും ആവശ്യമാണ്.",
    reviewed: true,
  },
  "receipt.explain.twiceSlots": {
    text: "ദിവസത്തിൽ രണ്ടുതവണയാണെങ്കിൽ കുറിപ്പടിയിലെ രണ്ട് സമയങ്ങളും ആവശ്യമാണ്.",
    reviewed: true,
  },
  "receipt.explain.timesMatch": {
    text: "സമയങ്ങളുടെ എണ്ണം ആവർത്തനത്തിന്റെ എണ്ണവുമായി പൊരുത്തപ്പെടണം (ദിവസേനയോ ആഴ്ചയിലൊരിക്കലോ ആണെങ്കിൽ 1; ദിവസത്തിൽ രണ്ടുതവണയാണെങ്കിൽ 2).",
    reviewed: true,
  },
  "receipt.explain.timingRequired": {
    text: "ഭക്ഷണവുമായി ബന്ധപ്പെട്ട സമയമോ കുറിപ്പടിയിലെ സമയമോ ചേർക്കുക.",
    reviewed: true,
  },
  "receipt.explain.ambiguous": {
    text: "ഒരു വിവരം വ്യക്തമല്ല. സ്ഥിരീകരിക്കുന്നതിന് മുമ്പ് അത് ശരിയാക്കുക.",
    reviewed: true,
  },
  "receipt.explain.unsupported": {
    text: "ഈ സമയക്രമത്തിന് പിന്തുണയില്ല. ഇത് തീർപ്പാക്കാതെ വെച്ച് ചികിത്സകനോട് ചോദിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.doctorOnly": {
    text: "ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത വാചകത്തെ മാത്രം അടിസ്ഥാനമാക്കി ഒരു നിർദ്ദേശം സ്ഥിരീകരിക്കാം.",
    reviewed: true,
  },
  "receipt.explain.staleText": {
    text: "തിരഞ്ഞെടുത്ത വാചകം ഇപ്പോൾ ട്രാൻസ്‌ക്രിപ്റ്റുമായി പൊരുത്തപ്പെടുന്നില്ല. വീണ്ടും തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.explain.revisionChanged": {
    text: "ഇത് തിരഞ്ഞെടുത്തതിനുശേഷം ട്രാൻസ്‌ക്രിപ്റ്റ് മാറി. വാക്കുകൾ വീണ്ടും തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.explain.versionStale": {
    text: "ഈ പതിപ്പ് പഴയതാണ്. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.explain.profileChanged": {
    text: "സജീവ പ്രൊഫൈൽ മാറി. ഒന്നും സൂക്ഷിച്ചിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.explain.medFallback": {
    text: "ഈ മരുന്ന് ഇതുവരെ സ്ഥിരീകരിക്കാനായിട്ടില്ല. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.fuMissing": {
    text: "ഫോളോ-അപ്പ് തീയതി ആവശ്യമാണ്.",
    reviewed: true,
  },
  "receipt.explain.fuRelative": {
    text: "തീയതി, കൺസൾട്ടേഷൻ തീയതിയും പറഞ്ഞ ഇടവേളയും ചേർത്തുള്ള തീയതിയുമായി പൊരുത്തപ്പെടുന്നില്ല. രണ്ടും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.fuFallback": {
    text: "ഈ ഫോളോ-അപ്പ് ഇതുവരെ ഉറപ്പാക്കാനായിട്ടില്ല. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.msMissing": {
    text: "എന്താണ് അളക്കേണ്ടത്, എത്ര തവണ അളക്കണം എന്നിവ ആവശ്യമാണ്.",
    reviewed: true,
  },
  "receipt.explain.msWeekly": {
    text: "ആഴ്ചതോറുമുള്ള അളവെടുപ്പ് ജോലികൾക്ക് ഇപ്പോൾ പിന്തുണയില്ല, കാരണം ആഴ്ചയിലെ ദിവസം രേഖപ്പെടുത്താൻ കഴിയില്ല. ഇത് തീർപ്പാക്കാതെ വെച്ച് ചികിത്സകനോട് ചോദിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.msFallback": {
    text: "ഈ അളവെടുപ്പ് ജോലി ഇതുവരെ ഉറപ്പാക്കാനായിട്ടില്ല. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.notePatient": {
    text: "രോഗിയുടെ സ്വന്തം പ്രസ്താവനയായി നിലനിർത്താൻ ഈ ഖണ്ഡിക ട്രാൻസ്‌ക്രിപ്റ്റിൽ രോഗി എന്ന് ലേബൽ ചെയ്യുക.",
    reviewed: true,
  },
  "receipt.explain.noteOther": {
    text: "ഈ കുറിപ്പ് മറ്റൊരു പ്രൊഫൈലിന്റേതാണ്. ഒന്നും സൂക്ഷിച്ചിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.explain.noteFallback": {
    text: "ഈ കുറിപ്പ് സൂക്ഷിക്കാനായില്ല. ഒന്നും സൂക്ഷിച്ചിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.med.heading": { text: "പരിശോധിക്കേണ്ട മരുന്ന്", reviewed: false },
  "receipt.med.section": { text: "മരുന്ന്", reviewed: false },
  "receipt.med.possible": {
    text: "{count} സാധ്യതയുള്ള മരുന്നുകൾ",
    reviewed: false,
  },
  "receipt.med.inCarePlan": { text: "പരിചരണ പദ്ധതിയിൽ", reviewed: false },
  "receipt.med.checking": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് പരിശോധിക്കുന്നു…",
    reviewed: false,
  },
  "receipt.med.stillNeeded": { text: "ഇനിയും വേണ്ടത്: {list}", reviewed: false },
  "receipt.med.stillNeededFooter": {
    text: "ഇനിയും വേണ്ടത്: {list}.",
    reviewed: false,
  },
  "receipt.med.chooseOne": {
    text: "പരിശോധിക്കാൻ ഒന്ന് തിരഞ്ഞെടുക്കുക",
    reviewed: false,
  },
  "receipt.med.reviewOrAdd": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് വിവരങ്ങൾ പരിശോധിക്കുകയോ ചേർക്കുകയോ ചെയ്യുക",
    reviewed: false,
  },
  "receipt.med.addMedicine": { text: "മരുന്ന് ചേർക്കുക", reviewed: false },
  "receipt.med.reviewMedicine": { text: "മരുന്ന് പരിശോധിക്കുക", reviewed: false },
  "receipt.med.reviewNext": { text: "നിർദ്ദേശിച്ച അടുത്ത മരുന്ന് പരിശോധിക്കുക", reviewed: false },
  "receipt.med.noMedication": {
    text: "ഒരു മരുന്നും കണ്ടെത്തിയില്ല. വിവരങ്ങൾ നൽകി ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകളുമായി ബന്ധിപ്പിക്കാം.",
    reviewed: false,
  },
  "receipt.med.chooseToReview": {
    text: "പരിശോധിക്കാൻ ഒരു മരുന്ന് തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "receipt.med.suggestedCheck": {
    text: "ട്രാൻസ്‌ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിച്ചത്. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.med.unnamed": { text: "പേരില്ലാത്ത മരുന്ന് {n}", reviewed: false },
  "receipt.med.unclear": {
    text: "{field} ട്രാൻസ്ക്രിപ്റ്റിൽ വ്യക്തമല്ല ({quote}). അത് ശൂന്യമായി വിട്ടു. കുറിപ്പടി പരിശോധിക്കുക.",
    reviewed: false,
  },
  "receipt.med.editDetails": {
    text: "മരുന്നിന്റെ വിവരങ്ങൾ തിരുത്തുക",
    reviewed: false,
  },
  "receipt.med.enterMissing": {
    text: "ഇല്ലാത്ത വിവരങ്ങൾ നൽകി ട്രാൻസ്ക്രിപ്റ്റിലെ കൃത്യമായ വാക്കുകളുമായി ബന്ധിപ്പിക്കുക.",
    reviewed: false,
  },
  "receipt.med.nameLabel": {
    text: "മരുന്നിന്റെ പേര്, പറഞ്ഞതുപോലെ",
    reviewed: false,
  },
  "receipt.med.namePlaceholder": { text: "Metformin", reviewed: false },
  "receipt.med.strengthAmount": { text: "ശക്തിയുടെ അളവ്", reviewed: false },
  "receipt.med.strengthUnit": { text: "ശക്തിയുടെ യൂണിറ്റ്", reviewed: false },
  "receipt.med.unitMg": { text: "mg", reviewed: false },
  "receipt.med.unitTablet": { text: "tablet", reviewed: false },
  "receipt.med.doseEach": { text: "ഓരോ തവണയും ഡോസ്", reviewed: false },
  "receipt.med.doseAmount": { text: "ഡോസിന്റെ അളവ്", reviewed: false },
  "receipt.med.doseUnit": { text: "ഡോസിന്റെ യൂണിറ്റ്", reviewed: false },
  "receipt.med.withMeals": { text: "ഭക്ഷണത്തോടൊപ്പം", reviewed: false },
  "receipt.med.mealTimingAria": {
    text: "മുമ്പ്, ശേഷം അല്ലെങ്കിൽ ഒപ്പം",
    reviewed: false,
  },
  "receipt.med.mealAria": { text: "ഭക്ഷണം", reviewed: false },
  "receipt.med.clockTimes": {
    text: "സമയങ്ങൾ, നൽകിയിട്ടുണ്ടെങ്കിൽ",
    reviewed: false,
  },
  "receipt.med.startDate": {
    text: "തുടങ്ങുന്ന തീയതി, നൽകിയിട്ടുണ്ടെങ്കിൽ",
    reviewed: false,
  },
  "receipt.med.notStated": { text: "പറഞ്ഞിട്ടില്ല", reviewed: false },
  "receipt.med.inPlan": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ",
    reviewed: false,
  },
  "receipt.med.inThisProfile": {
    text: "ഈ പ്രൊഫൈലിന്റെ പരിചരണ പദ്ധതിയിൽ",
    reviewed: false,
  },
  "receipt.med.appearsNow": {
    text: "ഇത് ഇപ്പോൾ ഇന്നത്തെ പട്ടികയിലും മരുന്നുകളിലും കാണിക്കും.",
    reviewed: false,
  },
  "receipt.med.versionLine": {
    text: "പരിചരണ പദ്ധതിയിൽ · പതിപ്പ് {version}",
    reviewed: false,
  },
  "receipt.med.tickNote": {
    text: "കുറിപ്പടിയുമായി ഒത്തുനോക്കുകയോ ചികിത്സകൻ ഉറപ്പാക്കുകയോ ചെയ്തതിനുശേഷം മാത്രം ഓരോ വിവരത്തിനും ടിക്ക് ചെയ്യുക.",
    reviewed: true,
  },
  "receipt.med.correctionWarn": {
    text: "നിലവിലുള്ള മരുന്നിന്റെ വിവരങ്ങളിൽ വരുത്തുന്ന തിരുത്തലാണിത്. സൂക്ഷിക്കുമ്പോൾ പതിപ്പ് {next} ഉണ്ടാകുകയും പതിപ്പ് {applied} പിൻവലിക്കപ്പെടുകയും ചെയ്യും. ഓരോ വിവരവും വീണ്ടും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.med.saveCorrection": {
    text: "തിരുത്ത് പതിപ്പ് {version} ആയി സേവ് ചെയ്യുക",
    reviewed: false,
  },
  "receipt.med.addToPlan": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ ചേർക്കുക",
    reviewed: false,
  },
  "receipt.med.addToThisPlan": {
    text: "ഈ പ്രൊഫൈലിന്റെ പരിചരണ പദ്ധതിയിൽ ചേർക്കുക",
    reviewed: false,
  },
  "receipt.med.correctThis": { text: "ഈ മരുന്ന് തിരുത്തുക", reviewed: false },
  "receipt.med.confirmFirst": {
    text: "ഓരോ വിവരവും ഉറപ്പാക്കി, അത് എങ്ങനെ സ്ഥിരീകരിച്ചെന്ന് തിരഞ്ഞെടുത്തതിനുശേഷം മാത്രമേ ഈ മരുന്ന് ചേർക്കാവൂ.",
    reviewed: true,
  },
  "receipt.med.added": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ 1 മരുന്ന് ചേർത്തു.",
    reviewed: false,
  },
  "receipt.med.version": {
    text: "പതിപ്പ് {version} ഇപ്പോൾ സജീവമാണ്. പതിപ്പ് {prev} ചരിത്രത്തിൽ സൂക്ഷിച്ചു.",
    reviewed: false,
  },
  "receipt.med.problemFallback": {
    text: "മൂല്യങ്ങൾ പരിശോധിക്കുക: സംഖ്യകൾ പോസിറ്റീവ് ആയിരിക്കണം, സമയം 08:00 പോലെയാകണം.",
    reviewed: false,
  },
  "receipt.med.suggestedDetails": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിച്ചത്. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: false,
  },
  "receipt.weekday.mon": { text: "തിങ്കൾ", reviewed: false },
  "receipt.weekday.tue": { text: "ചൊവ്വ", reviewed: false },
  "receipt.weekday.wed": { text: "ബുധൻ", reviewed: false },
  "receipt.weekday.thu": { text: "വ്യാഴം", reviewed: false },
  "receipt.weekday.fri": { text: "വെള്ളി", reviewed: false },
  "receipt.weekday.sat": { text: "ശനി", reviewed: false },
  "receipt.weekday.sun": { text: "ഞായർ", reviewed: false },
  "receipt.timing.before": { text: "മുമ്പ്", reviewed: false },
  "receipt.timing.after": { text: "ശേഷം", reviewed: false },
  "receipt.timing.with": { text: "ഒപ്പം", reviewed: false },
  "receipt.meal.breakfast": { text: "പ്രാതൽ", reviewed: false },
  "receipt.meal.lunch": { text: "ഉച്ചഭക്ഷണം", reviewed: false },
  "receipt.meal.dinner": { text: "അത്താഴം", reviewed: false },
  "receipt.meal.food": { text: "ഭക്ഷണം", reviewed: false },
  "receipt.freq.daily": { text: "ദിവസവും", reviewed: false },
  "receipt.freq.twice": { text: "ദിവസം രണ്ടുതവണ", reviewed: false },
  "receipt.freq.weekly": { text: "ആഴ്ചയിലൊരിക്കൽ", reviewed: false },
  "receipt.ms.heading": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് ഒരു അളവെടുപ്പ് ജോലി ചേർക്കുക",
    reviewed: false,
  },
  "receipt.ms.hint": {
    text: "ഡോക്ടറുടെ സ്വന്തം വാക്കുകൾ ഉപയോഗിക്കുക. ഡോക്ടർ നൽകാത്ത യൂണിറ്റുകളും ലക്ഷ്യങ്ങളും ഒഴിവാക്കുക; Sva ഒരിക്കലും അവ നിറയ്ക്കില്ല.",
    reviewed: false,
  },
  "receipt.ms.timingLabel": {
    text: "എപ്പോൾ (ഡോക്ടർ പറഞ്ഞതുപോലെ, പറഞ്ഞിട്ടുണ്ടെങ്കിൽ)",
    reviewed: false,
  },
  "receipt.ms.timingPlaceholder": { text: "എല്ലാ രാവിലെയും", reviewed: false },
  "receipt.ms.added": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ അളവെടുപ്പ് ജോലി ചേർത്തു.",
    reviewed: false,
  },
  "receipt.ms.taskLine": { text: "അളവെടുപ്പ് ജോലി · {state}", reviewed: false },
  "receipt.ms.unitTarget": { text: "യൂണിറ്റും ലക്ഷ്യവും", reviewed: false },
  "receipt.ms.notGiven": { text: "കൺസൾട്ടേഷനിൽ നൽകിയിട്ടില്ല", reviewed: false },
  "receipt.ms.addTask": { text: "അളവെടുപ്പ് ജോലി ചേർക്കുക", reviewed: false },
  "receipt.ms.useWordsFor": {
    text: "അളവെടുപ്പിന് ({label}) തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: false,
  },
  "receipt.ms.removeWordsFor": {
    text: "അളവെടുപ്പിന് ({label}) ഉള്ള വാക്കുകൾ നീക്കുക",
    reviewed: false,
  },
  "receipt.fu.openTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറന്ന് ഒരു ഖണ്ഡികയ്ക്കുള്ളിലെ വാക്കുകൾ തിരഞ്ഞെടുത്ത ശേഷം ബട്ടൺ വീണ്ടും അമർത്തുക.",
    reviewed: false,
  },
  "receipt.fu.saved": {
    text: "{name}-ന് ഫോളോ-അപ്പ് ഓർമ്മപ്പെടുത്തൽ സേവ് ചെയ്തു: {date}. ഇത് ബുക്കിംഗ് അല്ല.",
    reviewed: false,
  },
  "receipt.fu.alreadySaved": {
    text: "ഇതിനകം സേവ് ചെയ്തു. രണ്ടുതവണ ചേർത്തിട്ടില്ല.",
    reviewed: false,
  },
  "receipt.fu.heading": { text: "ഫോളോ-അപ്പ്", reviewed: false },
  "receipt.fu.dateNeeds": { text: "തീയതി വ്യക്തമാക്കേണ്ടതുണ്ട്", reviewed: false },
  "receipt.fu.checkDate": {
    text: "ഓർമ്മപ്പെടുത്തൽ സേവ് ചെയ്യുന്നതിന് മുമ്പ് തീയതി പരിശോധിക്കുക",
    reviewed: false,
  },
  "receipt.fu.openVisits": { text: "സന്ദർശനങ്ങൾ തുറക്കുക", reviewed: false },
  "receipt.fu.review": { text: "ഫോളോ-അപ്പ് പരിശോധിക്കുക", reviewed: false },
  "receipt.fu.addFromTranscript": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് ഫോളോ-അപ്പ് ചേർക്കുക",
    reviewed: false,
  },
  "receipt.fu.hint": {
    text: "ഡോക്ടർ തിരിച്ചുവരാൻ പറഞ്ഞത് എപ്പോഴെന്ന് നൽകുക. ഓരോ വിവരത്തിനും ട്രാൻസ്ക്രിപ്റ്റിലെ കൃത്യമായ വാക്കുകൾ തിരഞ്ഞെടുക്കുക. ഇത് ഒരു ഓർമ്മപ്പെടുത്തലാണ്, ബുക്കിംഗ് അല്ല.",
    reviewed: false,
  },
  "receipt.fu.suggestedFrom": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിച്ചത്. ഇടവേളയോ ആഴ്ചദിവസമോ ആയി പറഞ്ഞ തീയതികൾ {date} ലെ കൺസൾട്ടേഷൻ മുതൽ കണക്കാക്കി. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: false,
  },
  "receipt.fu.noneFound": {
    text: "ഫോളോ-അപ്പ് കണ്ടെത്തിയില്ല. ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകൾ നിങ്ങൾ തന്നെ തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "receipt.fu.unclear": {
    text: "{field} ട്രാൻസ്ക്രിപ്റ്റിൽ വ്യക്തമല്ല ({quote}). അത് ശൂന്യമായി വിട്ടു. എഴുതിയ കുറിപ്പ് പരിശോധിക്കുക അല്ലെങ്കിൽ ക്ലിനിക്കിനോട് ചോദിക്കുക.",
    reviewed: false,
  },
  "receipt.fu.howDate": { text: "തീയതി എങ്ങനെയാണ് പറഞ്ഞത്?", reviewed: false },
  "receipt.fu.intervalExample": {
    text: "ഇടവേളയായി, ഉദാഹരണത്തിന് “രണ്ടാഴ്ച കഴിഞ്ഞ്”",
    reviewed: false,
  },
  "receipt.fu.asDate": { text: "കലണ്ടർ തീയതിയായി", reviewed: false },
  "receipt.fu.interval": { text: "ഇടവേള", reviewed: false },
  "receipt.fu.intervalAmount": { text: "ഇടവേളയുടെ അളവ്", reviewed: false },
  "receipt.fu.intervalUnit": { text: "ഇടവേളയുടെ യൂണിറ്റ്", reviewed: false },
  "receipt.unit.days": { text: "ദിവസം", reviewed: false },
  "receipt.unit.weeks": { text: "ആഴ്ച", reviewed: false },
  "receipt.fu.consultDate": { text: "കൺസൾട്ടേഷൻ തീയതി", reviewed: false },
  "receipt.fu.intervalNote": {
    text: "ഇടവേള ഈ തീയതി മുതൽ {tz} സമയമേഖലയിലെ കലണ്ടർ ദിവസങ്ങളായി കണക്കാക്കുന്നു. ട്രാൻസ്ക്രിപ്റ്റ് പിന്നീട് ടൈപ്പ് ചെയ്തതാണെങ്കിൽ ഇത് മാറ്റുക.",
    reviewed: false,
  },
  "receipt.fu.followUpDate": { text: "ഫോളോ-അപ്പ് തീയതി", reviewed: false },
  "receipt.fu.relative": {
    text: "{consultDate} മുതൽ {amount} {unit} കഴിഞ്ഞ് {date}.",
    reviewed: false,
  },
  "receipt.fu.timeOnly": {
    text: "സമയം (ഡോക്ടർ നൽകിയിട്ടുണ്ടെങ്കിൽ മാത്രം)",
    reviewed: false,
  },
  "receipt.fu.placeOnly": {
    text: "സ്ഥലം (പറഞ്ഞിട്ടുണ്ടെങ്കിൽ മാത്രം)",
    reviewed: false,
  },
  "receipt.fu.dateOnlyNote": { text: "(തീയതി മാത്രം)", reviewed: false },
  "receipt.fu.problemFallback": {
    text: "മൂല്യങ്ങൾ പരിശോധിക്കുക: സമയം 10:30 പോലെയാകണം.",
    reviewed: false,
  },
  "receipt.fu.reminderLine": {
    text: "ഫോളോ-അപ്പ് ഓർമ്മപ്പെടുത്തൽ · {state}",
    reviewed: false,
  },
  "receipt.fu.saveReminder": {
    text: "ഫോളോ-അപ്പ് ഓർമ്മപ്പെടുത്തൽ സേവ് ചെയ്യുക",
    reviewed: false,
  },
  "receipt.fu.useWordsFor": {
    text: "ഫോളോ-അപ്പിന്റെ ({label}) തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: false,
  },
  "receipt.fu.removeWordsFor": {
    text: "ഫോളോ-അപ്പിന്റെ ({label}) വാക്കുകൾ നീക്കുക",
    reviewed: false,
  },
  "receipt.note.kept": {
    text: "കുറിപ്പ് പരിശോധനയ്ക്കായി സൂക്ഷിച്ചു. പരിചരണ പദ്ധതിയിൽ ഒന്നും ചേർത്തിട്ടില്ല.",
    reviewed: false,
  },
  "receipt.note.alreadyKept": {
    text: "ഈ കുറിപ്പ് നേരത്തെ സൂക്ഷിച്ചതാണ്. രണ്ടുതവണ സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "receipt.note.couldntKeep": {
    text: "സേവ് ചെയ്യാനായില്ല. ഒന്നും സൂക്ഷിച്ചില്ല.",
    reviewed: false,
  },
  "receipt.note.heading": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് ഒരു കുറിപ്പ് സൂക്ഷിക്കുക",
    reviewed: false,
  },
  "receipt.note.hint": {
    text: "ജീവിതശൈലി ഉപദേശം, രോഗി പറഞ്ഞ കാര്യം, അല്ലെങ്കിൽ വ്യക്തമല്ലാത്ത നിർദ്ദേശം എന്നിവയ്ക്ക്. നിങ്ങൾ തിരഞ്ഞെടുക്കുന്ന കൃത്യമായ വാക്കുകൾ കുറിപ്പ് സൂക്ഷിക്കും. {safe}",
    reviewed: false,
  },
  "receipt.note.safe": {
    text: "കുറിപ്പുകൾ പരിചരണ പദ്ധതി ഒരിക്കലും മാറ്റില്ല. അവ മരുന്ന് ഷെഡ്യൂൾ ചെയ്യുകയോ ഓർമ്മപ്പെടുത്തൽ വെക്കുകയോ ഡോസ് രേഖപ്പെടുത്തുകയോ ചെയ്യില്ല.",
    reviewed: false,
  },
  "receipt.note.wordsLabel": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകൾ",
    reviewed: false,
  },
  "receipt.note.kindQuestion": {
    text: "ഇത് ഏത് തരം കുറിപ്പാണ്?",
    reviewed: false,
  },
  "receipt.note.label": { text: "കുറിപ്പ്", reviewed: false },
  "receipt.note.kindNotChosen": {
    text: "തരം തിരഞ്ഞെടുത്തിട്ടില്ല",
    reviewed: false,
  },
  "receipt.note.keptNotAdded": {
    text: "പരിശോധനയ്ക്കായി സൂക്ഷിച്ചു, പരിചരണ പദ്ധതിയിൽ ചേർത്തിട്ടില്ല",
    reviewed: false,
  },
  "receipt.note.keepNote": { text: "കുറിപ്പ് സൂക്ഷിക്കുക", reviewed: false },
  "receipt.note.keptList": {
    text: "പരിശോധനയ്ക്കായി സൂക്ഷിച്ച കുറിപ്പുകൾ",
    reviewed: false,
  },
  "receipt.note.keptBadge": { text: "പരിശോധനയ്ക്കായി സൂക്ഷിച്ചു", reviewed: false },
  "receipt.note.selectButton": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിലെ കൃത്യമായ വാക്കുകൾ തിരഞ്ഞെടുക്കുക, തുടർന്ന് തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക അമർത്തുക.",
    reviewed: false,
  },
  "receipt.note.maxChars": {
    text: "ഒരു കുറിപ്പിന് {max} അക്ഷരങ്ങളോ അതിൽ കുറവോ തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "receipt.note.chooseKind": {
    text: "ഇത് ഏത് തരം കുറിപ്പാണെന്ന് തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "receipt.note.useWordsAria": {
    text: "ഈ കുറിപ്പിന് തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: false,
  },
  "receipt.note.removeWordsAria": {
    text: "ഈ കുറിപ്പിനുള്ള വാക്കുകൾ നീക്കുക",
    reviewed: false,
  },
  "receipt.noteKind.lifestyle": { text: "ജീവിതശൈലി ഉപദേശം", reviewed: false },
  "receipt.noteKind.patient_statement": {
    text: "രോഗിയുടെ സ്വന്തം പ്രസ്താവന",
    reviewed: false,
  },
  "receipt.noteKind.uncertain": {
    text: "വ്യക്തമല്ലാത്ത അല്ലെങ്കിൽ തീരാത്ത നിർദ്ദേശം",
    reviewed: false,
  },
  "receipt.read.loading": {
    text: "Ayu-യുടെ ശബ്ദം തയ്യാറാക്കുന്നു.",
    reviewed: false,
  },
  "receipt.read.playing": {
    text: "Ayu ഈ നിർദ്ദേശം ഉറക്കെ വായിക്കുന്നു.",
    reviewed: false,
  },
  "receipt.read.stop": { text: "നിർത്തുക", reviewed: false },
  "receipt.read.play": { text: "പ്ലേ ചെയ്യുക", reviewed: false },
  "receipt.read.again": { text: "വീണ്ടും ഉറക്കെ വായിക്കുക", reviewed: false },
  "receipt.read.readAloud": { text: "ഉറക്കെ വായിക്കുക", reviewed: false },
  "receipt.read.hintNamed": {
    text: "ഉറക്കെ വായിക്കുന്നത് പരിശോധനയല്ല. താഴെയുള്ള ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: false,
  },
  "receipt.read.hintNoName": {
    text: "ഉറക്കെ വായിക്കാൻ മരുന്നിന്റെ പേര് ചേർക്കുക.",
    reviewed: false,
  },
  "receipt.read.changed": {
    text: "ഉറക്കെ വായിച്ചതിന് ശേഷം മാറ്റം വന്നു. വീണ്ടും വായിക്കുക.",
    reviewed: false,
  },
};
