import type { FeatureCatalog } from "../../types";
import type { K } from "../en/receipt";

export const ml: FeatureCatalog<K>["ml"] = {
  "receipt.visitReview.sessionOnly": { text: "ഈ പേജ് വിട്ടാലോ വീണ്ടും ലോഡ് ചെയ്താലോ മാറ്റിവച്ച കാര്യങ്ങൾ നഷ്ടമാകും.", reviewed: false },
  "receipt.visitReview.finish": { text: "പൂർത്തിയാക്കുക", reviewed: false },
  "receipt.visitReview.title": { text: "ഈ സന്ദർശനം പരിശോധിക്കുക", reviewed: false },
  "receipt.visitReview.recap": { one: "1 കാര്യങ്ങൾ കണ്ടെത്തി. {uncertain} എണ്ണം കൂടുതൽ ശ്രദ്ധിച്ച് പരിശോധിക്കണം.", other: "{count} കാര്യങ്ങൾ കണ്ടെത്തി. {uncertain} എണ്ണം കൂടുതൽ ശ്രദ്ധിച്ച് പരിശോധിക്കണം.", reviewed: false },
  "receipt.visitReview.start": { text: "തുടങ്ങുക", reviewed: false },
  "receipt.visitReview.later": { text: "ഉറപ്പില്ല, പിന്നീട് തീരുമാനിക്കാം", reviewed: false },
  "receipt.visitReview.reject": { text: "ഇതൊരു നിർദ്ദേശമല്ല", reviewed: false },
  "receipt.visitReview.rejectConfirm": { text: "ഒഴിവാക്കുന്നത് സ്ഥിരീകരിക്കുക", reviewed: false },
  "receipt.visitReview.cancel": { text: "റദ്ദാക്കുക", reviewed: false },
  "receipt.visitReview.commands": { text: "ശബ്ദ നിർദ്ദേശങ്ങൾ", reviewed: false },
  "receipt.visitReview.examples": { text: "മാറ്റിവയ്ക്കാൻ “Later” അല്ലെങ്കിൽ “Next”, പുറത്തുകടക്കാൻ “Stop” എന്നു പറയുക. തൊട്ട് മാത്രമേ സ്ഥിരീകരിക്കാനാകൂ.", reviewed: false },
  "receipt.visitReview.end": { text: "{done} സ്ഥിരീകരിച്ചു · {deferred} പിന്നീട് · {rejected} ഒഴിവാക്കി", reviewed: false },
  "receipt.visitReview.resume": { text: "മാറ്റിവച്ചവ വീണ്ടും പരിശോധിക്കുക", reviewed: false },
  "receipt.title": { text: "പരിശോധന", reviewed: true },
  "receipt.common.selectInParagraph": {
    text: "മുകളിലുള്ള പകർപ്പിലെ ഒരു ഖണ്ഡികയ്ക്കുള്ളിലെ വാക്കുകൾ തിരഞ്ഞെടുത്ത ശേഷം ബട്ടൺ വീണ്ടും അമർത്തുക.",
    reviewed: true,
  },
  "receipt.common.suggestUnavailable": {
    text: "ഇപ്പോൾ നിർദ്ദേശങ്ങൾ ലഭ്യമല്ല.",
    reviewed: true,
  },
  "receipt.common.selectYourself": {
    text: "{error} ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകൾ നിങ്ങൾ തന്നെ തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.common.useWords": {
    text: "തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: true,
  },
  "receipt.common.remove": { text: "നീക്കുക", reviewed: true },
  "receipt.common.useWordsFor": {
    text: "{label} എന്നതിന് തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: true,
  },
  "receipt.common.removeWordsFor": {
    text: "{label} എന്നതിനുള്ള വാക്കുകൾ നീക്കുക",
    reviewed: true,
  },
  "receipt.common.notSpecified": {
    text: "വ്യക്തമാക്കിയിട്ടില്ല",
    reviewed: true,
  },
  "receipt.common.notSaid": { text: "പറഞ്ഞിട്ടില്ല", reviewed: true },
  "receipt.common.revision": {
    text: "പതിപ്പ് {rev} · {speaker}",
    reviewed: true,
  },
  "receipt.common.checkEachField": {
    text: "ഓരോ വിവരവും പരിശോധിക്കുക",
    reviewed: true,
  },
  "receipt.common.confirmSpeaker": {
    text: "സേവ് ചെയ്യുന്നതിന് മുമ്പ് ഇത് ആരാണ് പറഞ്ഞതെന്ന് ഉറപ്പാക്കുക",
    reviewed: true,
  },
  "receipt.common.couldntSave": {
    text: "സേവ് ചെയ്യാനായില്ല. ഒന്നും ചേർത്തില്ല.",
    reviewed: true,
  },
  "receipt.common.alreadySaved": {
    text: "ഇതിനകം പരിചരണ പദ്ധതിയിലുണ്ട്. രണ്ടുതവണ ചേർത്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.common.openTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കുക",
    reviewed: true,
  },
  "receipt.common.reading": { text: "ട്രാൻസ്ക്രിപ്റ്റ് വായിക്കുന്നു", reviewed: true },
  "receipt.common.suggest": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിക്കുക",
    reviewed: true,
  },
  "receipt.common.careReceipt": { text: "പരിചരണ രസീത്", reviewed: true },
  "receipt.common.labelValue": { text: "{label}: {value}", reviewed: true },
  "receipt.common.chooseHowConfirm": {
    text: "ഇത് എങ്ങനെ ഉറപ്പാക്കിയെന്ന് തിരഞ്ഞെടുത്ത് ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.common.dropped": {
    one: "ട്രാൻസ്ക്രിപ്റ്റിന്റെ ഈ പതിപ്പുമായി ഉദ്ധരിച്ച വാക്കുകൾ യോജിക്കാത്തതിനാൽ 1 നിർദ്ദേശം ഒഴിവാക്കി.",
    other:
      "ട്രാൻസ്ക്രിപ്റ്റിന്റെ ഈ പതിപ്പുമായി ഉദ്ധരിച്ച വാക്കുകൾ യോജിക്കാത്തതിനാൽ {count} നിർദ്ദേശങ്ങൾ ഒഴിവാക്കി.",
    reviewed: true,
  },
  "receipt.common.unused": {
    one: "ഖണ്ഡിക {list} യിലെ ചില വാക്കുകൾ നിർദ്ദേശങ്ങൾക്ക് ഉപയോഗിച്ചില്ല (പിന്തുണയ്ക്കുന്ന നിർദ്ദേശമല്ല, അല്ലെങ്കിൽ ആപ്പിനോട് പറഞ്ഞ വാചകം). അത് നിങ്ങൾ തന്നെ വായിക്കുക.",
    other:
      "ഖണ്ഡികകൾ {list} യിലെ ചില വാക്കുകൾ നിർദ്ദേശങ്ങൾക്ക് ഉപയോഗിച്ചില്ല (പിന്തുണയ്ക്കുന്ന നിർദ്ദേശമല്ല, അല്ലെങ്കിൽ ആപ്പിനോട് പറഞ്ഞ വാചകം). അവ നിങ്ങൾ തന്നെ വായിക്കുക.",
    reviewed: true,
  },
  "receipt.method.legendVerify": {
    text: "ഇത് എങ്ങനെ പരിശോധിച്ചു?",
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
    text: "എഴുതിയ കുറിപ്പോ കുറിപ്പടിയോ നോക്കി ഞാൻ ഉറപ്പാക്കി",
    reviewed: true,
  },
  "receipt.method.clinician": {
    text: "ഡോക്ടർ എന്നോടൊപ്പം ഇത് ഉറപ്പാക്കി",
    reviewed: true,
  },
  "receipt.state.savedInVisits": {
    text: "സന്ദർശനങ്ങളിൽ സേവ് ചെയ്തു",
    reviewed: true,
  },
  "receipt.state.readyToSave": {
    text: "തയ്യാർ · സേവ് ചെയ്യാം",
    reviewed: true,
  },
  "receipt.state.needsConfirmation": {
    text: "ഉറപ്പാക്കേണ്ടതുണ്ട്",
    reviewed: true,
  },
  "receipt.state.needsVerification": {
    text: "പരിശോധന ആവശ്യമാണ്",
    reviewed: true,
  },
  "receipt.field.name": { text: "മരുന്നിന്റെ പേര്", reviewed: true },
  "receipt.field.strength": { text: "ശക്തി", reviewed: true },
  "receipt.field.dose": { text: "ഡോസ്", reviewed: true },
  "receipt.field.frequency": { text: "എത്ര തവണ", reviewed: true },
  "receipt.field.frequencyShort": { text: "ആവൃത്തി", reviewed: true },
  "receipt.field.weekday": { text: "ആഴ്ചയിലെ ദിവസം", reviewed: true },
  "receipt.field.mealTiming": { text: "ഭക്ഷണവുമായുള്ള സമയം", reviewed: true },
  "receipt.field.explicitTimes": { text: "സമയങ്ങൾ", reviewed: true },
  "receipt.field.startDate": { text: "തുടങ്ങുന്ന തീയതി", reviewed: true },
  "receipt.field.fuDate": { text: "തീയതി", reviewed: true },
  "receipt.field.fuTime": { text: "സമയം", reviewed: true },
  "receipt.field.fuFacility": { text: "സ്ഥലം", reviewed: true },
  "receipt.field.msMetric": { text: "എന്താണ് അളക്കേണ്ടത്", reviewed: true },
  "receipt.field.msTiming": { text: "എപ്പോൾ", reviewed: true },
  "receipt.missing.name": { text: "മരുന്നിന്റെ പേര്", reviewed: true },
  "receipt.missing.dose": { text: "ഡോസ്", reviewed: true },
  "receipt.missing.frequency": { text: "എത്ര തവണ", reviewed: true },
  "receipt.missing.weekday": { text: "ആഴ്ചയിലെ ദിവസം", reviewed: true },
  "receipt.missing.timing": { text: "സമയം", reviewed: true },
  "receipt.block.selectWords": {
    text: "{field}: ഇത് പറയുന്ന വാക്കുകൾ ട്രാൻസ്ക്രിപ്റ്റിൽ തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.block.doctorVerify": {
    text: "നിങ്ങൾ തിരഞ്ഞെടുത്ത ഖണ്ഡികകളെ ട്രാൻസ്ക്രിപ്റ്റിൽ ഡോക്ടർ എന്ന് ലേബൽ ചെയ്യുക. ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ മാത്രമേ ഉറപ്പാക്കാനാകൂ.",
    reviewed: true,
  },
  "receipt.block.doctorConfirm": {
    text: "നിങ്ങൾ തിരഞ്ഞെടുത്ത ഖണ്ഡികകളെ ട്രാൻസ്ക്രിപ്റ്റിൽ ഡോക്ടർ എന്ന് ലേബൽ ചെയ്യുക. ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ മാത്രമേ ഉറപ്പാക്കാനാകൂ.",
    reviewed: true,
  },
  "receipt.block.keepLimit": {
    text: "ഓരോ വിവരവും 200 അക്ഷരങ്ങളിൽ താഴെ നിർത്തുക.",
    reviewed: true,
  },
  "receipt.explain.attested": {
    text: "'വ്യക്തമാക്കിയിട്ടില്ല' എന്ന് അടയാളപ്പെടുത്തിയവ ഉൾപ്പെടെ ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.medMissing": {
    text: "മരുന്നിന്റെ പേര്, ഡോസ്, എത്ര തവണ എന്നിവ നിർബന്ധമാണ്. ആഴ്ചയിലൊരിക്കലുള്ള മരുന്നിന് ദിവസവും വേണം.",
    reviewed: true,
  },
  "receipt.explain.twiceSlots": {
    text: "ദിവസം രണ്ടുതവണയ്ക്ക് കുറിപ്പടിയിലെ രണ്ട് സമയങ്ങൾ വേണം.",
    reviewed: true,
  },
  "receipt.explain.timesMatch": {
    text: "സമയങ്ങളുടെ എണ്ണം തവണകളുമായി യോജിക്കണം (ദിവസവും ആഴ്ചയിലും 1, ദിവസം രണ്ടുതവണ 2).",
    reviewed: true,
  },
  "receipt.explain.timingRequired": {
    text: "ഭക്ഷണവുമായുള്ള സമയമോ കുറിപ്പടിയിലെ സമയമോ ചേർക്കുക.",
    reviewed: true,
  },
  "receipt.explain.ambiguous": {
    text: "ഒരു വിവരം അവ്യക്തമാണ്. ഉറപ്പാക്കുന്നതിന് മുമ്പ് അത് ശരിയാക്കുക.",
    reviewed: true,
  },
  "receipt.explain.unsupported": {
    text: "ഈ ഷെഡ്യൂൾ പിന്തുണയ്ക്കുന്നില്ല. ഇത് തീർപ്പാക്കാതെ വെച്ച് ഡോക്ടറോട് ചോദിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.doctorOnly": {
    text: "ഡോക്ടർ എന്ന് ലേബൽ ചെയ്ത വാചകത്തിന് മാത്രമേ നിർദ്ദേശം ഉറപ്പാക്കാനാകൂ.",
    reviewed: true,
  },
  "receipt.explain.staleText": {
    text: "തിരഞ്ഞെടുത്ത വാചകം ഇപ്പോൾ ട്രാൻസ്ക്രിപ്റ്റുമായി യോജിക്കുന്നില്ല. വീണ്ടും തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.explain.revisionChanged": {
    text: "ഇത് തിരഞ്ഞെടുത്ത ശേഷം ട്രാൻസ്ക്രിപ്റ്റ് മാറി. വാക്കുകൾ വീണ്ടും തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.explain.versionStale": {
    text: "ഈ പതിപ്പ് പഴയതാണ്. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.explain.profileChanged": {
    text: "സജീവ പ്രൊഫൈൽ മാറി. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.explain.medFallback": {
    text: "ഈ മരുന്ന് ഇതുവരെ ഉറപ്പാക്കാനായിട്ടില്ല. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.fuMissing": {
    text: "ഫോളോ-അപ്പ് തീയതി നിർബന്ധമാണ്.",
    reviewed: true,
  },
  "receipt.explain.fuRelative": {
    text: "തീയതി, കൺസൾട്ടേഷൻ തീയതിയും പറഞ്ഞ ഇടവേളയും ചേർന്നതുമായി യോജിക്കുന്നില്ല. രണ്ടും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.fuFallback": {
    text: "ഈ ഫോളോ-അപ്പ് ഇതുവരെ ഉറപ്പാക്കാനായിട്ടില്ല. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.msMissing": {
    text: "എന്ത് അളക്കണം, എത്ര തവണ എന്നിവ നിർബന്ധമാണ്.",
    reviewed: true,
  },
  "receipt.explain.msWeekly": {
    text: "ആഴ്ചയിലാഴ്ചയുള്ള അളവെടുപ്പ് ഇതുവരെ പിന്തുണയ്ക്കുന്നില്ല, കാരണം ആഴ്ചയിലെ ദിവസം രേഖപ്പെടുത്താനാവില്ല. ഇത് തീർപ്പാക്കാതെ വെച്ച് ഡോക്ടറോട് ചോദിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.msFallback": {
    text: "ഈ അളവെടുപ്പ് ജോലി ഇതുവരെ ഉറപ്പാക്കാനായിട്ടില്ല. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.explain.notePatient": {
    text: "ഇത് രോഗിയുടെ സ്വന്തം പ്രസ്താവനയായി സൂക്ഷിക്കാൻ ട്രാൻസ്ക്രിപ്റ്റിൽ ഈ ഖണ്ഡികയെ രോഗി എന്ന് ലേബൽ ചെയ്യുക.",
    reviewed: true,
  },
  "receipt.explain.noteOther": {
    text: "ഈ കുറിപ്പ് മറ്റൊരു പ്രൊഫൈലിന്റേതാണ്. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.explain.noteFallback": {
    text: "ഈ കുറിപ്പ് സൂക്ഷിക്കാനായില്ല. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.med.heading": { text: "പരിശോധിക്കേണ്ട മരുന്ന്", reviewed: true },
  "receipt.med.section": { text: "മരുന്ന്", reviewed: true },
  "receipt.med.possible": {
    text: "{count} സാധ്യതയുള്ള മരുന്നുകൾ",
    reviewed: true,
  },
  "receipt.med.inCarePlan": { text: "പരിചരണ പദ്ധതിയിൽ", reviewed: true },
  "receipt.med.checking": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് പരിശോധിക്കുന്നു…",
    reviewed: true,
  },
  "receipt.med.stillNeeded": { text: "ഇനിയും വേണ്ടത്: {list}", reviewed: true },
  "receipt.med.stillNeededFooter": {
    text: "ഇനിയും വേണ്ടത്: {list}.",
    reviewed: true,
  },
  "receipt.med.chooseOne": {
    text: "പരിശോധിക്കാൻ ഒന്ന് തിരഞ്ഞെടുക്കുക",
    reviewed: true,
  },
  "receipt.med.reviewOrAdd": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് വിവരങ്ങൾ പരിശോധിക്കുകയോ ചേർക്കുകയോ ചെയ്യുക",
    reviewed: true,
  },
  "receipt.med.addMedicine": { text: "മരുന്ന് ചേർക്കുക", reviewed: true },
  "receipt.med.reviewMedicine": { text: "മരുന്ന് പരിശോധിക്കുക", reviewed: true },
  "receipt.med.reviewNext": { text: "നിർദ്ദേശിച്ച അടുത്ത മരുന്ന് പരിശോധിക്കുക", reviewed: true },
  "receipt.med.noMedication": {
    text: "ഒരു മരുന്നും കണ്ടെത്തിയില്ല. വിവരങ്ങൾ നൽകി ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകളുമായി ബന്ധിപ്പിക്കാം.",
    reviewed: true,
  },
  "receipt.med.chooseToReview": {
    text: "പരിശോധിക്കാൻ ഒരു മരുന്ന് തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.suggest.placeDevice": { text: "ഈ ഉപകരണത്തിൽ നിർദേശിച്ചത്", reviewed: false },
  "receipt.suggest.placeServer": { text: "Sva സെർവർ നിർദേശിച്ചത്", reviewed: false },
  "receipt.med.suggestedCheck": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിച്ചത്. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.med.unnamed": { text: "പേരില്ലാത്ത മരുന്ന് {n}", reviewed: true },
  "receipt.med.unclear": {
    text: "{field} ട്രാൻസ്ക്രിപ്റ്റിൽ വ്യക്തമല്ല ({quote}). അത് ശൂന്യമായി വിട്ടു. കുറിപ്പടി പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.med.editDetails": {
    text: "മരുന്നിന്റെ വിവരങ്ങൾ തിരുത്തുക",
    reviewed: true,
  },
  "receipt.med.enterMissing": {
    text: "ഇല്ലാത്ത വിവരങ്ങൾ നൽകി ട്രാൻസ്ക്രിപ്റ്റിലെ കൃത്യമായ വാക്കുകളുമായി ബന്ധിപ്പിക്കുക.",
    reviewed: true,
  },
  "receipt.med.nameLabel": {
    text: "മരുന്നിന്റെ പേര്, പറഞ്ഞതുപോലെ",
    reviewed: true,
  },
  "receipt.med.namePlaceholder": { text: "Metformin", reviewed: true },
  "receipt.med.strengthAmount": { text: "ശക്തിയുടെ അളവ്", reviewed: true },
  "receipt.med.strengthUnit": { text: "ശക്തിയുടെ യൂണിറ്റ്", reviewed: true },
  "receipt.med.unitMg": { text: "mg", reviewed: true },
  "receipt.med.unitTablet": { text: "tablet", reviewed: true },
  "receipt.med.doseEach": { text: "ഓരോ തവണയും ഡോസ്", reviewed: true },
  "receipt.med.doseAmount": { text: "ഡോസിന്റെ അളവ്", reviewed: true },
  "receipt.med.doseUnit": { text: "ഡോസിന്റെ യൂണിറ്റ്", reviewed: true },
  "receipt.med.withMeals": { text: "ഭക്ഷണത്തോടൊപ്പം", reviewed: true },
  "receipt.med.mealTimingAria": {
    text: "മുമ്പ്, ശേഷം അല്ലെങ്കിൽ ഒപ്പം",
    reviewed: true,
  },
  "receipt.med.mealAria": { text: "ഭക്ഷണം", reviewed: true },
  "receipt.med.clockTimes": {
    text: "സമയങ്ങൾ, നൽകിയിട്ടുണ്ടെങ്കിൽ",
    reviewed: true,
  },
  "receipt.med.startDate": {
    text: "തുടങ്ങുന്ന തീയതി, നൽകിയിട്ടുണ്ടെങ്കിൽ",
    reviewed: true,
  },
  "receipt.med.notStated": { text: "പറഞ്ഞിട്ടില്ല", reviewed: true },
  "receipt.med.inPlan": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ",
    reviewed: true,
  },
  "receipt.med.inThisProfile": {
    text: "ഈ പ്രൊഫൈലിന്റെ പരിചരണ പദ്ധതിയിൽ",
    reviewed: true,
  },
  "receipt.med.appearsNow": {
    text: "ഇത് ഇപ്പോൾ ഇന്നത്തെ പട്ടികയിലും മരുന്നുകളിലും കാണിക്കും.",
    reviewed: true,
  },
  "receipt.med.versionLine": {
    text: "പരിചരണ പദ്ധതിയിൽ · പതിപ്പ് {version}",
    reviewed: true,
  },
  "receipt.med.tickNote": {
    text: "കുറിപ്പടിയുമായി ഒത്തുനോക്കിയതിനോ ഡോക്ടർ ഉറപ്പാക്കിയതിനോ ശേഷം മാത്രം ഓരോ വിവരവും ടിക്ക് ചെയ്യുക.",
    reviewed: true,
  },
  "receipt.med.correctionWarn": {
    text: "ഇത് നിലവിലുള്ള മരുന്നിന്റെ തിരുത്താണ്. സേവ് ചെയ്യുമ്പോൾ പതിപ്പ് {next} ഉണ്ടാകും, പതിപ്പ് {applied} ഒഴിവാക്കും. ഓരോ വിവരവും വീണ്ടും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.med.saveCorrection": {
    text: "തിരുത്ത് പതിപ്പ് {version} ആയി സേവ് ചെയ്യുക",
    reviewed: true,
  },
  "receipt.med.addToPlan": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ ചേർക്കുക",
    reviewed: true,
  },
  "receipt.med.addToThisPlan": {
    text: "ഈ പ്രൊഫൈലിന്റെ പരിചരണ പദ്ധതിയിൽ ചേർക്കുക",
    reviewed: true,
  },
  "receipt.med.correctThis": { text: "ഈ മരുന്ന് തിരുത്തുക", reviewed: true },
  "receipt.med.confirmFirst": {
    text: "ഓരോ വിവരവും ഉറപ്പാക്കി, ഇത് എങ്ങനെ പരിശോധിച്ചെന്ന് തിരഞ്ഞെടുത്ത ശേഷമേ ഈ മരുന്ന് ചേർക്കാവൂ.",
    reviewed: true,
  },
  "receipt.med.added": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ 1 മരുന്ന് ചേർത്തു.",
    reviewed: true,
  },
  "receipt.med.version": {
    text: "പതിപ്പ് {version} ഇപ്പോൾ സജീവമാണ്. പതിപ്പ് {prev} ചരിത്രത്തിൽ സൂക്ഷിച്ചു.",
    reviewed: true,
  },
  "receipt.med.problemFallback": {
    text: "മൂല്യങ്ങൾ പരിശോധിക്കുക: സംഖ്യകൾ പോസിറ്റീവ് ആയിരിക്കണം, സമയം 08:00 പോലെയാകണം.",
    reviewed: true,
  },
  "receipt.med.suggestedDetails": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിച്ചത്. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.weekday.mon": { text: "തിങ്കൾ", reviewed: true },
  "receipt.weekday.tue": { text: "ചൊവ്വ", reviewed: true },
  "receipt.weekday.wed": { text: "ബുധൻ", reviewed: true },
  "receipt.weekday.thu": { text: "വ്യാഴം", reviewed: true },
  "receipt.weekday.fri": { text: "വെള്ളി", reviewed: true },
  "receipt.weekday.sat": { text: "ശനി", reviewed: true },
  "receipt.weekday.sun": { text: "ഞായർ", reviewed: true },
  "receipt.timing.before": { text: "മുമ്പ്", reviewed: true },
  "receipt.timing.after": { text: "ശേഷം", reviewed: true },
  "receipt.timing.with": { text: "ഒപ്പം", reviewed: true },
  "receipt.meal.breakfast": { text: "പ്രാതൽ", reviewed: true },
  "receipt.meal.lunch": { text: "ഉച്ചഭക്ഷണം", reviewed: true },
  "receipt.meal.dinner": { text: "അത്താഴം", reviewed: true },
  "receipt.meal.food": { text: "ഭക്ഷണം", reviewed: true },
  "receipt.freq.daily": { text: "ദിവസവും", reviewed: true },
  "receipt.freq.twice": { text: "ദിവസം രണ്ടുതവണ", reviewed: true },
  "receipt.freq.weekly": { text: "ആഴ്ചയിലൊരിക്കൽ", reviewed: true },
  "receipt.ms.heading": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് ഒരു അളവെടുപ്പ് ജോലി ചേർക്കുക",
    reviewed: true,
  },
  "receipt.ms.hint": {
    text: "ഡോക്ടറുടെ സ്വന്തം വാക്കുകൾ ഉപയോഗിക്കുക. ഡോക്ടർ നൽകാത്ത യൂണിറ്റുകളും ലക്ഷ്യങ്ങളും ഒഴിവാക്കുക; Sva ഒരിക്കലും അവ നിറയ്ക്കില്ല.",
    reviewed: true,
  },
  "receipt.ms.timingLabel": {
    text: "എപ്പോൾ (ഡോക്ടർ പറഞ്ഞതുപോലെ, പറഞ്ഞിട്ടുണ്ടെങ്കിൽ)",
    reviewed: true,
  },
  "receipt.ms.timingPlaceholder": { text: "എല്ലാ രാവിലെയും", reviewed: true },
  "receipt.ms.added": {
    text: "{name}-ന്റെ പരിചരണ പദ്ധതിയിൽ അളവെടുപ്പ് ജോലി ചേർത്തു.",
    reviewed: true,
  },
  "receipt.ms.taskLine": { text: "അളവെടുപ്പ് ജോലി · {state}", reviewed: true },
  "receipt.ms.unitTarget": { text: "യൂണിറ്റും ലക്ഷ്യവും", reviewed: true },
  "receipt.ms.notGiven": { text: "കൺസൾട്ടേഷനിൽ നൽകിയിട്ടില്ല", reviewed: true },
  "receipt.ms.addTask": { text: "അളവെടുപ്പ് ജോലി ചേർക്കുക", reviewed: true },
  "receipt.ms.useWordsFor": {
    text: "അളവെടുപ്പിന് ({label}) തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: true,
  },
  "receipt.ms.removeWordsFor": {
    text: "അളവെടുപ്പിന് ({label}) ഉള്ള വാക്കുകൾ നീക്കുക",
    reviewed: true,
  },
  "receipt.fu.openTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറന്ന് ഒരു ഖണ്ഡികയ്ക്കുള്ളിലെ വാക്കുകൾ തിരഞ്ഞെടുത്ത ശേഷം ബട്ടൺ വീണ്ടും അമർത്തുക.",
    reviewed: true,
  },
  "receipt.fu.saved": {
    text: "{name}-ന് ഫോളോ-അപ്പ് ഓർമ്മപ്പെടുത്തൽ സേവ് ചെയ്തു: {date}. ഇത് ബുക്കിംഗ് അല്ല.",
    reviewed: true,
  },
  "receipt.fu.alreadySaved": {
    text: "ഇതിനകം സേവ് ചെയ്തു. രണ്ടുതവണ ചേർത്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.fu.heading": { text: "തുടർപരിശോധന", reviewed: true },
  "receipt.fu.dateNeeds": { text: "തീയതി വ്യക്തമാക്കേണ്ടതുണ്ട്", reviewed: true },
  "receipt.fu.checkDate": {
    text: "ഓർമ്മപ്പെടുത്തൽ സേവ് ചെയ്യുന്നതിന് മുമ്പ് തീയതി പരിശോധിക്കുക",
    reviewed: true,
  },
  "receipt.fu.openVisits": { text: "സന്ദർശനങ്ങൾ തുറക്കുക", reviewed: true },
  "receipt.fu.review": { text: "ഫോളോ-അപ്പ് പരിശോധിക്കുക", reviewed: true },
  "receipt.fu.addFromTranscript": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് ഫോളോ-അപ്പ് ചേർക്കുക",
    reviewed: true,
  },
  "receipt.fu.hint": {
    text: "ഡോക്ടർ തിരിച്ചുവരാൻ പറഞ്ഞത് എപ്പോഴെന്ന് നൽകുക. ഓരോ വിവരത്തിനും ട്രാൻസ്ക്രിപ്റ്റിലെ കൃത്യമായ വാക്കുകൾ തിരഞ്ഞെടുക്കുക. ഇത് ഒരു ഓർമ്മപ്പെടുത്തലാണ്, ബുക്കിംഗ് അല്ല.",
    reviewed: true,
  },
  "receipt.fu.suggestedFrom": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് നിർദ്ദേശിച്ചത്. ഇടവേളയോ ആഴ്ചദിവസമോ ആയി പറഞ്ഞ തീയതികൾ {date} ലെ കൺസൾട്ടേഷൻ മുതൽ കണക്കാക്കി. ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.fu.noneFound": {
    text: "ഫോളോ-അപ്പ് കണ്ടെത്തിയില്ല. ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകൾ നിങ്ങൾ തന്നെ തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.fu.unclear": {
    text: "{field} ട്രാൻസ്ക്രിപ്റ്റിൽ വ്യക്തമല്ല ({quote}). അത് ശൂന്യമായി വിട്ടു. എഴുതിയ കുറിപ്പ് പരിശോധിക്കുക അല്ലെങ്കിൽ ക്ലിനിക്കിനോട് ചോദിക്കുക.",
    reviewed: true,
  },
  "receipt.fu.howDate": { text: "തീയതി എങ്ങനെയാണ് പറഞ്ഞത്?", reviewed: true },
  "receipt.fu.intervalExample": {
    text: "ഇടവേളയായി, ഉദാഹരണത്തിന് “രണ്ടാഴ്ച കഴിഞ്ഞ്”",
    reviewed: true,
  },
  "receipt.fu.asDate": { text: "കലണ്ടർ തീയതിയായി", reviewed: true },
  "receipt.fu.interval": { text: "ഇടവേള", reviewed: true },
  "receipt.fu.intervalAmount": { text: "ഇടവേളയുടെ അളവ്", reviewed: true },
  "receipt.fu.intervalUnit": { text: "ഇടവേളയുടെ യൂണിറ്റ്", reviewed: true },
  "receipt.unit.days": { text: "ദിവസം", reviewed: true },
  "receipt.unit.weeks": { text: "ആഴ്ച", reviewed: true },
  "receipt.fu.consultDate": { text: "കൺസൾട്ടേഷൻ തീയതി", reviewed: true },
  "receipt.fu.intervalNote": {
    text: "ഇടവേള ഈ തീയതി മുതൽ {tz} സമയമേഖലയിലെ കലണ്ടർ ദിവസങ്ങളായി കണക്കാക്കുന്നു. ട്രാൻസ്ക്രിപ്റ്റ് പിന്നീട് ടൈപ്പ് ചെയ്തതാണെങ്കിൽ ഇത് മാറ്റുക.",
    reviewed: true,
  },
  "receipt.fu.followUpDate": { text: "ഫോളോ-അപ്പ് തീയതി", reviewed: true },
  "receipt.fu.relative": {
    text: "{consultDate} മുതൽ {amount} {unit} കഴിഞ്ഞ് {date}.",
    reviewed: true,
  },
  "receipt.fu.timeOnly": {
    text: "സമയം (ഡോക്ടർ നൽകിയിട്ടുണ്ടെങ്കിൽ മാത്രം)",
    reviewed: true,
  },
  "receipt.fu.placeOnly": {
    text: "സ്ഥലം (പറഞ്ഞിട്ടുണ്ടെങ്കിൽ മാത്രം)",
    reviewed: true,
  },
  "receipt.fu.dateOnlyNote": { text: "(തീയതി മാത്രം)", reviewed: true },
  "receipt.fu.problemFallback": {
    text: "മൂല്യങ്ങൾ പരിശോധിക്കുക: സമയം 10:30 പോലെയാകണം.",
    reviewed: true,
  },
  "receipt.fu.reminderLine": {
    text: "ഫോളോ-അപ്പ് ഓർമ്മപ്പെടുത്തൽ · {state}",
    reviewed: true,
  },
  "receipt.fu.saveReminder": {
    text: "ഫോളോ-അപ്പ് ഓർമ്മപ്പെടുത്തൽ സേവ് ചെയ്യുക",
    reviewed: true,
  },
  "receipt.fu.useWordsFor": {
    text: "ഫോളോ-അപ്പിന്റെ ({label}) തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: true,
  },
  "receipt.fu.removeWordsFor": {
    text: "ഫോളോ-അപ്പിന്റെ ({label}) വാക്കുകൾ നീക്കുക",
    reviewed: true,
  },
  "receipt.note.kept": {
    text: "കുറിപ്പ് പരിശോധനയ്ക്കായി സൂക്ഷിച്ചു. പരിചരണ പദ്ധതിയിൽ ഒന്നും ചേർത്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.note.alreadyKept": {
    text: "ഈ കുറിപ്പ് നേരത്തെ സൂക്ഷിച്ചതാണ്. രണ്ടുതവണ സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "receipt.note.couldntKeep": {
    text: "സേവ് ചെയ്യാനായില്ല. ഒന്നും സൂക്ഷിച്ചില്ല.",
    reviewed: true,
  },
  "receipt.note.heading": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന് ഒരു കുറിപ്പ് സൂക്ഷിക്കുക",
    reviewed: true,
  },
  "receipt.note.hint": {
    text: "ജീവിതശൈലി ഉപദേശം, രോഗി പറഞ്ഞ കാര്യം, അല്ലെങ്കിൽ വ്യക്തമല്ലാത്ത നിർദ്ദേശം എന്നിവയ്ക്ക്. നിങ്ങൾ തിരഞ്ഞെടുക്കുന്ന കൃത്യമായ വാക്കുകൾ കുറിപ്പ് സൂക്ഷിക്കും. {safe}",
    reviewed: true,
  },
  "receipt.note.safe": {
    text: "കുറിപ്പുകൾ പരിചരണ പദ്ധതി ഒരിക്കലും മാറ്റില്ല. അവ മരുന്ന് ഷെഡ്യൂൾ ചെയ്യുകയോ ഓർമ്മപ്പെടുത്തൽ വെക്കുകയോ ഡോസ് രേഖപ്പെടുത്തുകയോ ചെയ്യില്ല.",
    reviewed: true,
  },
  "receipt.note.wordsLabel": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിലെ വാക്കുകൾ",
    reviewed: true,
  },
  "receipt.note.kindQuestion": {
    text: "ഇത് ഏത് തരം കുറിപ്പാണ്?",
    reviewed: true,
  },
  "receipt.note.label": { text: "കുറിപ്പ്", reviewed: true },
  "receipt.note.kindNotChosen": {
    text: "തരം തിരഞ്ഞെടുത്തിട്ടില്ല",
    reviewed: true,
  },
  "receipt.note.keptNotAdded": {
    text: "പരിശോധനയ്ക്കായി സൂക്ഷിച്ചു, പരിചരണ പദ്ധതിയിൽ ചേർത്തിട്ടില്ല",
    reviewed: true,
  },
  "receipt.note.keepNote": { text: "കുറിപ്പ് സൂക്ഷിക്കുക", reviewed: true },
  "receipt.note.keptList": {
    text: "പരിശോധനയ്ക്കായി സൂക്ഷിച്ച കുറിപ്പുകൾ",
    reviewed: true,
  },
  "receipt.note.keptBadge": { text: "പരിശോധനയ്ക്കായി സൂക്ഷിച്ചു", reviewed: true },
  "receipt.note.selectButton": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിലെ കൃത്യമായ വാക്കുകൾ തിരഞ്ഞെടുക്കുക, തുടർന്ന് തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക അമർത്തുക.",
    reviewed: true,
  },
  "receipt.note.maxChars": {
    text: "ഒരു കുറിപ്പിന് {max} അക്ഷരങ്ങളോ അതിൽ കുറവോ തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.note.chooseKind": {
    text: "ഇത് ഏത് തരം കുറിപ്പാണെന്ന് തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "receipt.note.useWordsAria": {
    text: "ഈ കുറിപ്പിന് തിരഞ്ഞെടുത്ത വാക്കുകൾ ഉപയോഗിക്കുക",
    reviewed: true,
  },
  "receipt.note.removeWordsAria": {
    text: "ഈ കുറിപ്പിനുള്ള വാക്കുകൾ നീക്കുക",
    reviewed: true,
  },
  "receipt.noteKind.lifestyle": { text: "ജീവിതശൈലി ഉപദേശം", reviewed: true },
  "receipt.noteKind.patient_statement": {
    text: "രോഗിയുടെ സ്വന്തം പ്രസ്താവന",
    reviewed: true,
  },
  "receipt.noteKind.uncertain": {
    text: "വ്യക്തമല്ലാത്ത അല്ലെങ്കിൽ തീരാത്ത നിർദ്ദേശം",
    reviewed: true,
  },
  "receipt.read.loading": {
    text: "Ayu-യുടെ ശബ്ദം തയ്യാറാക്കുന്നു.",
    reviewed: true,
  },
  "receipt.read.playing": {
    text: "Ayu ഈ നിർദ്ദേശം ഉറക്കെ വായിക്കുന്നു.",
    reviewed: true,
  },
  "receipt.read.stop": { text: "നിർത്തുക", reviewed: true },
  "receipt.read.play": { text: "പ്ലേ ചെയ്യുക", reviewed: true },
  "receipt.read.again": { text: "വീണ്ടും ഉറക്കെ വായിക്കുക", reviewed: true },
  "receipt.read.readAloud": { text: "ഉറക്കെ വായിക്കുക", reviewed: true },
  "receipt.read.hintNamed": {
    text: "ഉറക്കെ വായിക്കുന്നത് പരിശോധനയല്ല. താഴെയുള്ള ഓരോ വിവരവും പരിശോധിക്കുക.",
    reviewed: true,
  },
  "receipt.read.hintNoName": {
    text: "ഉറക്കെ വായിക്കാൻ മരുന്നിന്റെ പേര് ചേർക്കുക.",
    reviewed: true,
  },
  "receipt.read.changed": {
    text: "ഉറക്കെ വായിച്ചതിന് ശേഷം മാറ്റം വന്നു. വീണ്ടും വായിക്കുക.",
    reviewed: true,
  },
  "receipt.compare.action": { text: "കുറിപ്പടിയുമായി താരതമ്യം ചെയ്യുക", reviewed: false },
  "receipt.compare.title": { text: "സന്ദർശനവും കുറിപ്പടിയും", reviewed: false },
  "receipt.compare.pick": { text: "ഏത് കുറിപ്പടി?", reviewed: false },
  "receipt.compare.docDated": { text: "{date} തീയതിയിലെ കുറിപ്പടി", reviewed: false },
  "receipt.compare.docUndated": { text: "തീയതിയില്ലാത്ത കുറിപ്പടി", reviewed: false },
  "receipt.compare.placeDevice": { text: "കുറിപ്പടി ഈ ഉപകരണത്തിൽ തന്നെ വായിക്കുന്നു.", reviewed: false },
  "receipt.compare.placeServer": { text: "നിങ്ങളുടെ അനുമതിയോടെ, മരുന്നുകൾ വായിക്കാൻ ഈ കുറിപ്പടിയിലെ എഴുത്ത് Sva സെർവറിലേക്ക് അയക്കും.", reviewed: false },
  "receipt.compare.consent": { text: "ഈ കുറിപ്പടിയിലെ എഴുത്ത് Sva സെർവറിലേക്ക് അയയ്ക്കാൻ ഞാൻ സമ്മതിക്കുന്നു.", reviewed: false },
  "receipt.compare.run": { text: "താരതമ്യം ചെയ്യുക", reviewed: false },
  "receipt.compare.running": { text: "താരതമ്യം ചെയ്യുന്നു", reviewed: false },
  "receipt.compare.failed": { text: "ഇപ്പോൾ താരതമ്യം ചെയ്യാനായില്ല. ഓരോ കാര്യവും നിങ്ങൾക്ക് തുടർന്നും പരിശോധിക്കാം.", reviewed: false },
  "receipt.compare.intro": { text: "ഇവിടത്തെ തിരഞ്ഞെടുപ്പ് ഫോം പൂരിപ്പിക്കുക മാത്രമേ ചെയ്യൂ. ഓരോ വിവരവും നിങ്ങൾ തന്നെ പരിശോധിക്കണം.", reviewed: false },
  "receipt.compare.said": { text: "പറഞ്ഞത്", reviewed: false },
  "receipt.compare.onPrescription": { text: "കുറിപ്പടിയിൽ", reviewed: false },
  "receipt.compare.notClear": { text: "വ്യക്തമല്ല", reviewed: false },
  "receipt.compare.notGiven": { text: "നൽകിയിട്ടില്ല", reviewed: false },
  "receipt.compare.useSaid": { text: "പറഞ്ഞത് ഉപയോഗിക്കുക", reviewed: false },
  "receipt.compare.usePrescription": { text: "കുറിപ്പടിയിലേത് ഉപയോഗിക്കുക", reviewed: false },
  "receipt.compare.later": { text: "പിന്നീട് തീരുമാനിക്കാം", reviewed: false },
  "receipt.compare.matches": { text: "കുറിപ്പടിയുമായി ചേരുന്നു", reviewed: false },
  "receipt.compare.onlyVisit": { text: "ഈ കുറിപ്പടിയിൽ ഇല്ല", reviewed: false },
  "receipt.compare.onlyDocument": { text: "കുറിപ്പടിയിൽ മാത്രം, ഈ സന്ദർശനത്തിൽ ഇല്ല", reviewed: false },
  "receipt.compare.noDifferences": { text: "തിരഞ്ഞെടുക്കേണ്ട വ്യത്യാസങ്ങളില്ല.", reviewed: false },
  "receipt.compare.changed": { text: "ഉറവിടം മാറി. ദയവായി വീണ്ടും തിരഞ്ഞെടുക്കുക.", reviewed: false },
  "receipt.compare.chooseAgain": { text: "വീണ്ടും താരതമ്യം ചെയ്യുക", reviewed: false },
  "receipt.compare.prefilled": { text: "കുറിപ്പടിയിൽ നിന്ന് പൂരിപ്പിച്ചത്: {fields}. ഇവ കുറിപ്പടിയുമായി ഒത്തുനോക്കുക.", reviewed: false },
  "receipt.compare.checking": { text: "കുറിപ്പടി പരിശോധിക്കുന്നു", reviewed: false },
  "receipt.compare.dropped": { one: "വാക്കുകൾ ചേരാത്തതിനാൽ കുറിപ്പടിയിൽ നിന്നുള്ള 1 നിർദ്ദേശം ഒഴിവാക്കി.", other: "വാക്കുകൾ ചേരാത്തതിനാൽ കുറിപ്പടിയിൽ നിന്നുള്ള {count} നിർദ്ദേശങ്ങൾ ഒഴിവാക്കി.", reviewed: false },
};
