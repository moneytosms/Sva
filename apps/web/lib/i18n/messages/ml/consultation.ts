import type { FeatureCatalog } from "../../types";
import type { K } from "../en/consultation";

export const ml: FeatureCatalog<K>["ml"] = {
  "consultation.title": { text: "കൺസൾട്ടേഷൻ", reviewed: false },
  "consultation.answer.checking": { text: "പരിശോധിക്കുന്നു…", reviewed: false },
  "consultation.answer.checkingTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് പരിശോധിക്കുന്നു…",
    reviewed: false,
  },
  "consultation.answer.choose": {
    text: "സാധ്യതയുള്ള ഉത്തരം തിരഞ്ഞെടുക്കുക",
    reviewed: false,
  },
  "consultation.answer.confirmDoctor": {
    text: "ഡോക്ടർ ഇത് പറഞ്ഞു എന്ന് ഉറപ്പാക്കുക",
    reviewed: false,
  },
  "consultation.answer.confirmed": { text: "ഉറപ്പിച്ചത്", reviewed: false },
  "consultation.answer.confirmSpeaker": {
    text: "സേവ് ചെയ്യുന്നതിന് മുൻപ് ഇത് ആരാണ് പറഞ്ഞതെന്ന് ഉറപ്പാക്കുക",
    reviewed: false,
  },
  "consultation.answer.mark": {
    text: "ഉത്തരം നൽകിയതായി അടയാളപ്പെടുത്തുക",
    reviewed: false,
  },
  "consultation.answer.none": {
    text: "ഉത്തരം തിരഞ്ഞെടുത്തിട്ടില്ല",
    reviewed: false,
  },
  "consultation.answer.notFound": {
    text: "വ്യക്തമായ ഉത്തരം കണ്ടെത്തിയില്ല.",
    reviewed: false,
  },
  "consultation.answer.open": { text: "ഇപ്പോഴും തുറന്നിരിക്കുന്നു", reviewed: false },
  "consultation.answer.quote": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിലെ ഭാഗം",
    reviewed: false,
  },
  "consultation.answer.reopen": {
    text: "ചോദ്യം വീണ്ടും തുറക്കുക",
    reviewed: false,
  },
  "consultation.answer.speakerConfirmed": {
    text: "ഈ ഉത്തരത്തിന്റെ സംസാരിച്ചയാൾ ഉറപ്പാക്കി",
    reviewed: false,
  },
  "consultation.answer.suggested": { text: "നിർദേശിച്ചത്", reviewed: false },
  "consultation.answer.unavailable": {
    text: "സ്വയമേവയുള്ള പൊരുത്തപ്പെടുത്തൽ ലഭ്യമല്ല. ട്രാൻസ്ക്രിപ്റ്റ് ഇപ്പോഴും പരിശോധിക്കാം.",
    reviewed: false,
  },
  "consultation.backToTranscripts": {
    text: "ട്രാൻസ്ക്രിപ്റ്റുകളിലേക്ക് മടങ്ങുക",
    reviewed: false,
  },
  "consultation.chooseProfile": {
    text: "ആദ്യം ഒരു പ്രൊഫൈൽ തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.discard.confirm": {
    one: "ഈ ട്രാൻസ്ക്രിപ്റ്റും {count} പതിപ്പും ഒഴിവാക്കണോ? ഇത് തിരികെ എടുക്കാനാവില്ല.",
    other:
      "ഈ ട്രാൻസ്ക്രിപ്റ്റും എല്ലാ {count} പതിപ്പുകളും ഒഴിവാക്കണോ? ഇത് തിരികെ എടുക്കാനാവില്ല.",
    reviewed: false,
  },
  "consultation.discard.confirm.no": {
    text: "വേണ്ട, സൂക്ഷിക്കുക",
    reviewed: false,
  },
  "consultation.discard.confirm.yes": { text: "ഒഴിവാക്കുക", reviewed: false },
  "consultation.discard.transcript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ഒഴിവാക്കുക",
    reviewed: false,
  },
  "consultation.edit.cancel": { text: "എഡിറ്റ് റദ്ദാക്കുക", reviewed: false },
  "consultation.edit.save": {
    text: "പതിപ്പ് {n} ആയി സേവ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.edit.speaker": {
    text: "ഖണ്ഡിക {n}-ലെ സംസാരിക്കുന്നയാൾ",
    reviewed: false,
  },
  "consultation.edit.start": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് എഡിറ്റ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.edit.text": { text: "ഖണ്ഡിക {n}-ലെ വാചകം", reviewed: false },
  "consultation.enter.title": {
    text: "ഒരു ട്രാൻസ്ക്രിപ്റ്റ് നൽകുക",
    reviewed: false,
  },
  "consultation.enter.toggle": {
    text: "ടൈപ്പ് ചെയ്യുക, അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക",
    reviewed: false,
  },
  "consultation.error.discard": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റ് ഒഴിവാക്കാനായില്ല.",
    reviewed: false,
  },
  "consultation.error.emptyParagraph": {
    text: "ഒരു ഖണ്ഡിക ശൂന്യമാണ്. വാചകം ചേർക്കുക, അല്ലെങ്കിൽ യഥാർഥ വാക്കുകൾ നിലനിർത്തുക.",
    reviewed: false,
  },
  "consultation.error.load": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റ് ലോഡ് ചെയ്യാനായില്ല.",
    reviewed: false,
  },
  "consultation.error.save": {
    text: "ഈ പതിപ്പ് സേവ് ചെയ്യാനായില്ല. നിങ്ങളുടെ മാറ്റങ്ങൾ ഇപ്പോഴും ഇവിടെയുണ്ട്.",
    reviewed: false,
  },
  "consultation.form.addError": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ചേർക്കാനായില്ല. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "consultation.form.demoLabel": { text: "ഡെമോ കൺസൾട്ടേഷൻ", reviewed: false },
  "consultation.form.language": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിന്റെ ഭാഷ",
    reviewed: false,
  },
  "consultation.form.source": { text: "ഉറവിടം", reviewed: false },
  "consultation.form.sourceDemo": {
    text: "ഉദാഹരണ കൺസൾട്ടേഷൻ",
    reviewed: false,
  },
  "consultation.form.sourceTyped": {
    text: "പറഞ്ഞത് ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഒട്ടിക്കുക",
    reviewed: false,
  },
  "consultation.form.submit": { text: "ട്രാൻസ്ക്രിപ്റ്റ് ചേർക്കുക", reviewed: false },
  "consultation.form.transcript": { text: "ട്രാൻസ്ക്രിപ്റ്റ്", reviewed: false },
  "consultation.goToToday": { text: "ഇന്നത്തേക്ക് പോകുക", reviewed: false },
  "consultation.group.followUp": { text: "തുടർപരിശോധന", reviewed: false },
  "consultation.group.medicineCourse": {
    text: "മരുന്നിന്റെ കോഴ്സ്",
    reviewed: false,
  },
  "consultation.group.medicines": { text: "മരുന്നുകൾ", reviewed: false },
  "consultation.group.nextSteps": { text: "അടുത്ത ഘട്ടങ്ങൾ", reviewed: false },
  "consultation.group.testToArrange": {
    text: "ഏർപ്പാടാക്കേണ്ട പരിശോധന",
    reviewed: false,
  },
  "consultation.item.followUp": { text: "തുടർപരിശോധന", reviewed: false },
  "consultation.item.measurement": { text: "അളവെടുക്കൽ ജോലി", reviewed: false },
  "consultation.item.medicine": { text: "മരുന്ന്", reviewed: false },
  "consultation.item.note": { text: "കുറിപ്പ്", reviewed: false },
  "consultation.keep.label": { text: "ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കുക", reviewed: false },
  "consultation.keep.offHint": {
    text: "ഓഫ്: പേജ് റീലോഡ് ചെയ്യുമ്പോഴോ വിട്ടുപോകുമ്പോഴോ ഒഴിവാക്കപ്പെടും.",
    reviewed: false,
  },
  "consultation.keep.onHint": {
    text: "നിങ്ങൾ ഒഴിവാക്കുന്നതുവരെ ഈ പ്രൊഫൈലിനായി സേവ് ചെയ്തിരിക്കും. എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "consultation.loadError": {
    text: "ട്രാൻസ്ക്രിപ്റ്റുകൾ ലോഡ് ചെയ്യാനായില്ല.",
    reviewed: false,
  },
  "consultation.loading": { text: "ലോഡ് ചെയ്യുന്നു.", reviewed: false },
  "consultation.more.toggle": { text: "മറ്റൊരു ഇനം ചേർക്കുക", reviewed: false },
  "consultation.question.add": { text: "ചോദ്യം ചേർക്കുക", reviewed: false },
  "consultation.question.back": {
    text: "കൺസൾട്ടേഷനിലേക്ക് മടങ്ങുക",
    reviewed: false,
  },
  "consultation.question.cancel": {
    text: "റെക്കോർഡിങ് റദ്ദാക്കുക",
    reviewed: false,
  },
  "consultation.question.full": {
    text: "{max} ചോദ്യങ്ങൾ ചേർത്തു.",
    reviewed: false,
  },
  "consultation.question.notice.added": {
    text: "ചോദ്യം സേവ് ചെയ്തു.",
    reviewed: false,
  },
  "consultation.question.notice.canceled": {
    text: "റെക്കോർഡിങ് റദ്ദാക്കി.",
    reviewed: false,
  },
  "consultation.question.notice.heard": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്ത ചോദ്യം പരിശോധിച്ച ശേഷം ചേർക്കുക.",
    reviewed: false,
  },
  "consultation.question.notice.removed": {
    text: "ചോദ്യം നീക്കി.",
    reviewed: false,
  },
  "consultation.question.notice.saveFailed": {
    text: "മാറ്റം സേവ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
    reviewed: false,
  },
  "consultation.question.notice.transcribeFailed": {
    text: "ചോദ്യം ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക, അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യുക.",
    reviewed: false,
  },
  "consultation.question.notice.tryShorter": {
    text: "ചെറിയ ചോദ്യം പറയുക, അല്ലെങ്കിൽ ഇവിടെ ടൈപ്പ് ചെയ്യുക.",
    reviewed: false,
  },
  "consultation.question.paused": {
    text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി.",
    reviewed: false,
  },
  "consultation.question.preparing": {
    text: "നിങ്ങളുടെ ചോദ്യം തയ്യാറാക്കുന്നു.",
    reviewed: false,
  },
  "consultation.question.recording": {
    text: "നിങ്ങളുടെ ചോദ്യം റെക്കോർഡ് ചെയ്യുന്നു.",
    reviewed: false,
  },
  "consultation.question.remove": { text: "നീക്കുക", reviewed: false },
  "consultation.question.removeAria": {
    text: "ചോദ്യം {n} നീക്കുക",
    reviewed: false,
  },
  "consultation.question.saving": { text: "സേവ് ചെയ്യുന്നു…", reviewed: false },
  "consultation.question.speak": {
    text: "{language} ഭാഷയിൽ ചോദ്യം പറയുക",
    reviewed: false,
  },
  "consultation.question.speechHint": {
    text: "നിങ്ങൾ സംസാരിച്ചാൽ, അത് ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യാൻ Sva സ്പീച്ച് സേവനത്തിലേക്ക് റെക്കോർഡിങ് അയയ്ക്കും.",
    reviewed: false,
  },
  "consultation.question.stop": {
    text: "നിർത്തി ചോദ്യം ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.question.title": {
    text: "ഡോക്ടറോടുള്ള ചോദ്യങ്ങൾ",
    reviewed: false,
  },
  "consultation.question.yours": { text: "നിങ്ങളുടെ ചോദ്യം", reviewed: false },
  "consultation.record.again": {
    text: "വീണ്ടും റെക്കോർഡ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.record.announce.attesting": {
    text: "റെക്കോർഡ് ചെയ്യുന്നതിന് മുൻപ് എല്ലാവരും സമ്മതിച്ചെന്ന് ഉറപ്പാക്കുക.",
    reviewed: false,
  },
  "consultation.record.announce.cancelled": {
    text: "റെക്കോർഡിങ് റദ്ദാക്കി. ശബ്ദം ഒഴിവാക്കി.",
    reviewed: false,
  },
  "consultation.record.announce.done": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാർ.",
    reviewed: false,
  },
  "consultation.record.announce.error": {
    text: "റെക്കോർഡിങ് നിലച്ചു. സന്ദേശം കാണുക.",
    reviewed: false,
  },
  "consultation.record.announce.listening": {
    text: "റെക്കോർഡ് ചെയ്യുന്നു.",
    reviewed: false,
  },
  "consultation.record.announce.paused": {
    text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി.",
    reviewed: false,
  },
  "consultation.record.announce.requesting": {
    text: "മൈക്രോഫോൺ അനുമതിക്കായി കാത്തിരിക്കുന്നു.",
    reviewed: false,
  },
  "consultation.record.announce.stopping": {
    text: "റെക്കോർഡിങ് നിലച്ചു. ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു.",
    reviewed: false,
  },
  "consultation.record.announce.transcribing": {
    text: "നിങ്ങളുടെ ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു.",
    reviewed: false,
  },
  "consultation.record.cancel": { text: "റദ്ദാക്കുക", reviewed: false },
  "consultation.record.cancelAria": {
    text: "റദ്ദാക്കി ശബ്ദം ഒഴിവാക്കുക",
    reviewed: false,
  },
  "consultation.record.checkAgain": {
    text: "വീണ്ടും പരിശോധിക്കുക",
    reviewed: false,
  },
  "consultation.record.checking": {
    text: "സംസാരം തിരിച്ചറിയൽ പരിശോധിക്കുന്നു.",
    reviewed: false,
  },
  "consultation.record.consent.audio": { text: "ഓഡിയോ", reviewed: false },
  "consultation.record.consent.audioValue": {
    text: "ഈ പേജിന്റെ മെമ്മറിയിൽ മാത്രം, ട്രാൻസ്ക്രിപ്ഷന് ശേഷം ഒഴിവാക്കും. ഒരിക്കലും സേവ് ചെയ്യില്ല.",
    reviewed: false,
  },
  "consultation.record.consent.close": { text: "റദ്ദാക്കുക", reviewed: false },
  "consultation.record.consent.demoNote": {
    text: "നിങ്ങൾ ഉറപ്പാക്കിയ ശേഷം മാത്രമേ മൈക്രോഫോൺ അനുമതി ചോദിക്കൂ. ഇത് ഒരു ഡെമോ സമ്മതരേഖയാണ്, നിയമപരമായ തെളിവല്ല.",
    reviewed: false,
  },
  "consultation.record.consent.destination": {
    text: "ഓഡിയോ എവിടേക്ക് പോകുന്നു",
    reviewed: false,
  },
  "consultation.record.consent.destinationCloud": {
    text: "ഒരിക്കൽ മാത്രം Sarvam ക്ലൗഡിലേക്ക് (Sarvam AI, ഇന്ത്യ) അയയ്ക്കുന്നു. മറ്റൊരു സേവനത്തിലേക്കും അയയ്ക്കില്ല.",
    reviewed: false,
  },
  "consultation.record.consent.destinationLocal": {
    text: "ഒരിക്കൽ മാത്രം Sva സ്പീച്ച് സേവനത്തിലേക്ക് അയയ്ക്കുന്നു. മറ്റൊരു സേവനത്തിലേക്കും അയയ്ക്കില്ല.",
    reviewed: false,
  },
  "consultation.record.consent.eyebrow": {
    text: "റെക്കോർഡ് ചെയ്യുന്നതിന് മുൻപ്",
    reviewed: false,
  },
  "consultation.record.consent.heading": {
    text: "ഇവിടെയുള്ള എല്ലാവരും റെക്കോർഡ് ചെയ്യാൻ സമ്മതിക്കുന്നുണ്ടോ?",
    reviewed: false,
  },
  "consultation.record.consent.keepLabel": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കുക",
    reviewed: false,
  },
  "consultation.record.consent.language": {
    text: "ഈ സന്ദർശനത്തിൽ സംസാരിക്കുന്ന ഭാഷ",
    reviewed: false,
  },
  "consultation.record.consent.limit": { text: "പരിധി", reviewed: false },
  "consultation.record.consent.limitValue": {
    text: "2:00, അതിനുശേഷം നിലച്ച് ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യും",
    reviewed: false,
  },
  "consultation.record.consent.notNow": {
    text: "ഇപ്പോൾ വേണ്ട",
    reviewed: false,
  },
  "consultation.record.consent.profile": { text: "പ്രൊഫൈൽ", reviewed: false },
  "consultation.record.consent.purpose": { text: "ഉദ്ദേശ്യം", reviewed: false },
  "consultation.record.consent.purposeValue": {
    text: "നിങ്ങൾക്ക് പരിശോധിക്കാനും തിരുത്താനും കഴിയുന്ന ട്രാൻസ്ക്രിപ്റ്റ്",
    reviewed: false,
  },
  "consultation.record.consent.start": {
    text: "എല്ലാവരും സമ്മതിച്ചു, റെക്കോർഡ് തുടങ്ങുക",
    reviewed: false,
  },
  "consultation.record.discardAgain": {
    text: "ഒഴിവാക്കി വീണ്ടും റെക്കോർഡ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.record.failure.denied": {
    text: "മൈക്രോഫോൺ ആക്‌സസ് തടഞ്ഞിരിക്കുന്നു. റെക്കോർഡ് ചെയ്യാൻ, ബ്രൗസറിന്റെ സൈറ്റ് ക്രമീകരണങ്ങളിൽ ഈ സൈറ്റിന് മൈക്രോഫോൺ അനുവദിക്കുക, പിന്നെ വീണ്ടും റെക്കോർഡ് ചെയ്യുക തിരഞ്ഞെടുക്കുക. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.invalidReply": {
    text: "Sva അപ്രതീക്ഷിത മറുപടി അയച്ചു. ഒന്നും തുറന്നിട്ടില്ല.",
    reviewed: false,
  },
  "consultation.record.failure.noMic": {
    text: "പ്രവർത്തിക്കുന്ന മൈക്രോഫോൺ കണ്ടെത്തിയില്ല. ഒന്ന് കണക്ട് ചെയ്തിട്ടുണ്ടെന്നും മറ്റൊരു ആപ്പ് ഉപയോഗിക്കുന്നില്ലെന്നും ഉറപ്പാക്കുക. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.noSpeech": {
    text: "റെക്കോർഡിങ്ങിൽ സംസാരം കേട്ടില്ല. ശബ്ദം ഒഴിവാക്കി. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.recorder": {
    text: "റെക്കോർഡിങ് പരാജയപ്പെട്ടു, ഒന്നും സൂക്ഷിച്ചില്ല. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.rejected": {
    text: "ഈ റെക്കോർഡിങ് Sva-ക്ക് ഉപയോഗിക്കാനായില്ല. ശബ്ദം ഒഴിവാക്കി. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.tooLarge": {
    text: "റെക്കോർഡിങ് വളരെ വലുതായി, ഒഴിവാക്കി. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.tooLong": {
    text: "റെക്കോർഡിങ് 2 മിനിറ്റിൽ കൂടുതലായിരുന്നതിനാൽ ഒഴിവാക്കി. ചെറിയ ക്ലിപ്പ് റെക്കോർഡ് ചെയ്യുക. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.failure.unavailable": {
    text: "വോയ്സ് പ്രോസസിങ് ലഭ്യമല്ല. നിങ്ങളുടെ സേവ് ചെയ്ത രേഖകൾ ഇപ്പോഴും ഈ ഉപകരണത്തിലുണ്ട്.",
    reviewed: false,
  },
  "consultation.record.failure.unsupported": {
    text: "ഈ ബ്രൗസറിന് ഇവിടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യാനാകില്ല. റെക്കോർഡിങ്ങിന് സുരക്ഷിത കണക്ഷനിലുള്ള പുതിയ ബ്രൗസർ വേണം. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.openFailed": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കാനായില്ല. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "consultation.record.openInvalid": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കാനായില്ല. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.pause": {
    text: "താൽക്കാലികമായി നിർത്തുക",
    reviewed: false,
  },
  "consultation.record.prepareQuestions": {
    text: "ഡോക്ടറോടുള്ള ചോദ്യങ്ങൾ തയ്യാറാക്കുക",
    reviewed: false,
  },
  "consultation.record.questionsCount": {
    text: "ഡോക്ടറോടുള്ള ചോദ്യങ്ങൾ ({n})",
    reviewed: false,
  },
  "consultation.record.resume": { text: "തുടരുക", reviewed: false },
  "consultation.record.start": { text: "റെക്കോർഡ് തുടങ്ങുക", reviewed: false },
  "consultation.record.status.autoStopped": {
    text: "2:00 പരിധിയിൽ റെക്കോർഡിങ് നിലച്ചു. ഇതിന് 2 മിനിറ്റ് വരെ എടുക്കാം.",
    reviewed: false,
  },
  "consultation.record.status.left": {
    text: "{left} ബാക്കി. റെക്കോർഡിങ് അവസാനിക്കുമ്പോൾ നിങ്ങളുടെ ട്രാൻസ്ക്രിപ്റ്റ് വരും.",
    reviewed: false,
  },
  "consultation.record.status.limitOf": {
    text: "{limit} ൽ",
    reviewed: false,
  },
  "consultation.record.status.paused": {
    text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി",
    reviewed: false,
  },
  "consultation.record.status.preparing": {
    text: "നിങ്ങളുടെ ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു",
    reviewed: false,
  },
  "consultation.record.status.recording": {
    text: "റെക്കോർഡ് ചെയ്യുന്നു",
    reviewed: false,
  },
  "consultation.record.status.takeUp": {
    text: "ഇതിന് 2 മിനിറ്റ് വരെ എടുക്കാം.",
    reviewed: false,
  },
  "consultation.record.status.waiting": {
    text: "മൈക്രോഫോൺ അനുമതിക്കായി കാത്തിരിക്കുന്നു",
    reviewed: false,
  },
  "consultation.record.stop": {
    text: "നിർത്തി ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.record.sttOff": {
    text: "സംസാരം തിരിച്ചറിയൽ ഇപ്പോൾ ലഭ്യമല്ല, അതിനാൽ റെക്കോർഡിങ് ഓഫാണ്. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.sttOffWith": {
    text: "സംസാരം തിരിച്ചറിയൽ ഇപ്പോൾ ലഭ്യമല്ല, അതിനാൽ റെക്കോർഡിങ് ഓഫാണ്. {status} ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.record.title": {
    text: "കൺസൾട്ടേഷൻ റെക്കോർഡ് ചെയ്യുക",
    reviewed: false,
  },
  "consultation.record.tryAgain": { text: "വീണ്ടും ശ്രമിക്കുക", reviewed: false },
  "consultation.retention.discarded": {
    text: "സൂക്ഷിച്ചിട്ടില്ല: പേജ് റീലോഡ് ചെയ്യുമ്പോഴോ വിട്ടുപോകുമ്പോഴോ ഒഴിവാക്കും",
    reviewed: false,
  },
  "consultation.retention.kept": {
    text: "ഈ ഉപകരണത്തിൽ സൂക്ഷിച്ചിരിക്കുന്നു, എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല",
    reviewed: false,
  },
  "consultation.review.count": {
    one: "{count} ഇനം പരിശോധിക്കുക",
    other: "{count} ഇനങ്ങൾ പരിശോധിക്കുക",
    reviewed: false,
  },
  "consultation.review.followUpNext": {
    text: "അടുത്തതായി തുടർപരിശോധന പരിശോധിക്കുക",
    reviewed: false,
  },
  "consultation.review.medicine": {
    text: "മരുന്ന് പരിശോധിക്കുക",
    reviewed: false,
  },
  "consultation.review.needed": {
    text: "നിങ്ങളുടെ പരിശോധന ആവശ്യമാണ്",
    reviewed: false,
  },
  "consultation.review.overview": { text: "അവലോകനം", reviewed: false },
  "consultation.review.play": { text: "ചോദ്യം പ്ലേ ചെയ്യുക", reviewed: false },
  "consultation.review.questionsTitle": {
    text: "നിങ്ങളുടെ ചോദ്യങ്ങൾ",
    reviewed: false,
  },
  "consultation.review.readAloud": {
    text: "എന്റെ ചോദ്യം ഉറക്കെ വായിക്കുക",
    reviewed: false,
  },
  "consultation.review.stopReading": { text: "വായന നിർത്തുക", reviewed: false },
  "consultation.review.tabsAria": {
    text: "അവലോകന വിഭാഗങ്ങൾ",
    reviewed: false,
  },
  "consultation.review.title": { text: "സന്ദർശന പരിശോധന", reviewed: false },
  "consultation.review.updateFailed": {
    text: "ആ ചോദ്യം അപ്‌ഡേറ്റ് ചെയ്യാനായില്ല. ട്രാൻസ്ക്രിപ്റ്റ് വീണ്ടും തുറന്ന് ശ്രമിക്കുക.",
    reviewed: false,
  },
  "consultation.revision": { text: "പതിപ്പ് {n}", reviewed: false },
  "consultation.revision.history": { text: "പതിപ്പ് ചരിത്രം", reviewed: false },
  "consultation.revision.meta": {
    text: "പതിപ്പ് {latest}-ൽ {shown} · സേവ് ചെയ്തത് {time}",
    reviewed: false,
  },
  "consultation.revision.metaOriginal": {
    text: "പതിപ്പ് {latest}-ൽ {shown} · യഥാർഥ ഉറവിടം · സേവ് ചെയ്തത് {time}",
    reviewed: false,
  },
  "consultation.revision.original": {
    text: "പതിപ്പ് {n} · യഥാർഥം",
    reviewed: false,
  },
  "consultation.saved.delete": {
    text: "ഈ കൺസൾട്ടേഷൻ ഒഴിവാക്കുക",
    reviewed: false,
  },
  "consultation.saved.empty": {
    text: "{name}-ന് ഇതുവരെ സേവ് ചെയ്ത ട്രാൻസ്ക്രിപ്റ്റുകളൊന്നുമില്ല. ഒന്ന് ചേർക്കുമ്പോൾ “ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കുക” ഓൺ ചെയ്യുക.",
    reviewed: false,
  },
  "consultation.saved.meta": {
    text: "{retention} · അപ്‌ഡേറ്റ് ചെയ്തത് {time}",
    reviewed: false,
  },
  "consultation.saved.title": {
    text: "സേവ് ചെയ്ത ട്രാൻസ്ക്രിപ്റ്റുകൾ",
    reviewed: false,
  },
  "consultation.source.cloud": {
    text: "റെക്കോർഡിങ്, Sarvam (ക്ലൗഡ്) ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്തത്",
    reviewed: false,
  },
  "consultation.source.fixture": {
    text: "ഉദാഹരണ കൺസൾട്ടേഷൻ",
    reviewed: false,
  },
  "consultation.source.local": {
    text: "റെക്കോർഡിങ്, Sva ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്തത്",
    reviewed: false,
  },
  "consultation.source.manual": { text: "സ്വമേധയാ നൽകിയത്", reviewed: false },
  "consultation.speaker.doctor": { text: "ഡോക്ടർ", reviewed: false },
  "consultation.speaker.labeled": {
    text: "{who} (നിങ്ങൾ അടയാളപ്പെടുത്തിയത്)",
    reviewed: false,
  },
  "consultation.speaker.patient": { text: "രോഗി", reviewed: false },
  "consultation.speaker.unknown": {
    text: "അജ്ഞാത സംസാരിക്കുന്നയാൾ",
    reviewed: false,
  },
  "consultation.storageUnavailable": {
    text: "ഈ ബ്രൗസറിന് ലോക്കൽ സ്റ്റോറേജ് തുറക്കാനായില്ല. സാധാരണ (സ്വകാര്യമല്ലാത്ത) വിൻഡോ പരീക്ഷിക്കുക.",
    reviewed: false,
  },
  "consultation.summary.added": {
    text: "ചെക്ക്‌ലിസ്റ്റിൽ ചേർത്തു",
    reviewed: false,
  },
  "consultation.summary.confirm": {
    text: "ഉറപ്പാക്കി ചേർക്കുക",
    reviewed: false,
  },
  "consultation.summary.confirmAria": {
    text: "ഡോക്ടറുടെ നിർദേശം ഉറപ്പാക്കി ചേർക്കുക: {text}",
    reviewed: false,
  },
  "consultation.summary.confirmSpeaker": {
    text: "സേവ് ചെയ്യുന്നതിന് മുൻപ് ഇത് ആരാണ് പറഞ്ഞതെന്ന് ഉറപ്പാക്കുക",
    reviewed: false,
  },
  "consultation.summary.finding": {
    text: "പ്രധാന വാക്യങ്ങൾ കണ്ടെത്തുന്നു…",
    reviewed: false,
  },
  "consultation.summary.none": {
    text: "വ്യക്തമായ പ്രധാന ഭാഗങ്ങളൊന്നും കണ്ടെത്തിയില്ല.",
    reviewed: false,
  },
  "consultation.summary.openTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കുക",
    reviewed: false,
  },
  "consultation.summary.taskFailed": {
    text: "ജോലി ചേർക്കാനായില്ല. സന്ദർശനങ്ങളിലെ നിങ്ങളുടെ ചെക്ക്‌ലിസ്റ്റ് പരിശോധിക്കുക.",
    reviewed: false,
  },
  "consultation.summary.taskSaved": {
    text: "അടുത്ത സന്ദർശനത്തിന് മുൻപുള്ളതിൽ ജോലി ചേർത്തു.",
    reviewed: false,
  },
  "consultation.summary.tasksHint": {
    text: "ഡോക്ടർ ഈ വാക്കുകൾ അതേപടി നിങ്ങളുടെ ചെക്ക്‌ലിസ്റ്റിൽ ചേർക്കാൻ നിർദേശിച്ചതാണെന്ന് ഉറപ്പാക്കുക.",
    reviewed: false,
  },
  "consultation.summary.tasksTitle": {
    text: "അടുത്ത സന്ദർശനത്തിനുള്ള നിർദിഷ്ട ജോലികൾ",
    reviewed: false,
  },
  "consultation.summary.title": { text: "സന്ദർശന സംഗ്രഹം", reviewed: false },
  "consultation.summary.unavailable": {
    text: "സംഗ്രഹം ലഭ്യമല്ല. ട്രാൻസ്ക്രിപ്റ്റ് ഇപ്പോഴും തുറക്കാം.",
    reviewed: false,
  },
  "consultation.task.added": {
    text: "അടുത്ത സന്ദർശനത്തിന് മുൻപുള്ളതിൽ ചേർത്തു.",
    reviewed: false,
  },
  "consultation.task.addSelected": {
    text: "തിരഞ്ഞെടുത്ത വാക്കുകൾ സന്ദർശന ചെക്ക്‌ലിസ്റ്റിൽ ചേർക്കുക",
    reviewed: false,
  },
  "consultation.task.failed": {
    text: "ജോലി ചേർക്കാനായില്ല. സന്ദർശനങ്ങളിലെ പട്ടിക പരിശോധിക്കുക.",
    reviewed: false,
  },
  "consultation.task.select": {
    text: "ഡോക്ടർ എന്ന് അടയാളപ്പെടുത്തിയ ഒരു ഖണ്ഡികയിൽ നിന്ന് 300 അക്ഷരം വരെ തിരഞ്ഞെടുക്കുക.",
    reviewed: false,
  },
  "consultation.transcript.backLatest": {
    text: "ഏറ്റവും പുതിയ പതിപ്പിലേക്ക് മടങ്ങുക",
    reviewed: false,
  },
  "consultation.transcript.loading": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ലോഡ് ചെയ്യുന്നു.",
    reviewed: false,
  },
  "consultation.transcript.title": { text: "ട്രാൻസ്ക്രിപ്റ്റ്", reviewed: false },
};
