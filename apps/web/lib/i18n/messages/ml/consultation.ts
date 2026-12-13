import type { FeatureCatalog } from "../../types";
import type { K } from "../en/consultation";

export const ml: FeatureCatalog<K>["ml"] = {
  "consultation.title": { text: "കൺസൾട്ടേഷൻ", reviewed: true },
  "consultation.answer.checking": { text: "പരിശോധിക്കുന്നു…", reviewed: true },
  "consultation.answer.checkingTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് പരിശോധിക്കുന്നു…",
    reviewed: true,
  },
  "consultation.answer.choose": {
    text: "സാധ്യതയുള്ള ഉത്തരം തിരഞ്ഞെടുക്കുക",
    reviewed: true,
  },
  "consultation.answer.confirmDoctor": {
    text: "ഡോക്ടർ ഇത് പറഞ്ഞു എന്ന് ഉറപ്പാക്കുക",
    reviewed: true,
  },
  "consultation.answer.confirmed": { text: "ഉറപ്പിച്ചത്", reviewed: true },
  "consultation.answer.confirmSpeaker": {
    text: "സേവ് ചെയ്യുന്നതിന് മുൻപ് ഇത് ആരാണ് പറഞ്ഞതെന്ന് ഉറപ്പാക്കുക",
    reviewed: true,
  },
  "consultation.answer.mark": {
    text: "ഉത്തരം നൽകിയതായി അടയാളപ്പെടുത്തുക",
    reviewed: true,
  },
  "consultation.answer.none": {
    text: "ഉത്തരം തിരഞ്ഞെടുത്തിട്ടില്ല",
    reviewed: true,
  },
  "consultation.answer.notFound": {
    text: "വ്യക്തമായ ഉത്തരം കണ്ടെത്തിയില്ല.",
    reviewed: true,
  },
  "consultation.answer.open": { text: "ഇപ്പോഴും തുറന്നിരിക്കുന്നു", reviewed: true },
  "consultation.answer.quote": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിലെ ഭാഗം",
    reviewed: true,
  },
  "consultation.answer.reopen": {
    text: "ചോദ്യം വീണ്ടും തുറക്കുക",
    reviewed: true,
  },
  "consultation.answer.speakerConfirmed": {
    text: "ഈ ഉത്തരത്തിന്റെ സംസാരിച്ചയാൾ ഉറപ്പാക്കി",
    reviewed: true,
  },
  "consultation.answer.suggested": { text: "നിർദേശിച്ചത്", reviewed: true },
  "consultation.answer.unavailable": {
    text: "സ്വയമേവയുള്ള പൊരുത്തപ്പെടുത്തൽ ലഭ്യമല്ല. ട്രാൻസ്ക്രിപ്റ്റ് ഇപ്പോഴും പരിശോധിക്കാം.",
    reviewed: true,
  },
  "consultation.backToTranscripts": {
    text: "ട്രാൻസ്ക്രിപ്റ്റുകളിലേക്ക് മടങ്ങുക",
    reviewed: true,
  },
  "consultation.chooseProfile": {
    text: "ആദ്യം ഒരു പ്രൊഫൈൽ തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.discard.confirm": {
    one: "ഈ ട്രാൻസ്ക്രിപ്റ്റും {count} പതിപ്പും ഒഴിവാക്കണോ? ഇത് തിരികെ എടുക്കാനാവില്ല.",
    other:
      "ഈ ട്രാൻസ്ക്രിപ്റ്റും എല്ലാ {count} പതിപ്പുകളും ഒഴിവാക്കണോ? ഇത് തിരികെ എടുക്കാനാവില്ല.",
    reviewed: true,
  },
  "consultation.discard.confirm.no": {
    text: "വേണ്ട, സൂക്ഷിക്കുക",
    reviewed: true,
  },
  "consultation.discard.confirm.yes": { text: "ഒഴിവാക്കുക", reviewed: true },
  "consultation.discard.transcript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ഒഴിവാക്കുക",
    reviewed: true,
  },
  "consultation.edit.cancel": { text: "എഡിറ്റ് റദ്ദാക്കുക", reviewed: true },
  "consultation.edit.save": {
    text: "പതിപ്പ് {n} ആയി സേവ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.edit.speaker": {
    text: "ഖണ്ഡിക {n}-ലെ സംസാരിക്കുന്നയാൾ",
    reviewed: true,
  },
  "consultation.edit.start": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് എഡിറ്റ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.edit.text": { text: "ഖണ്ഡിക {n}-ലെ വാചകം", reviewed: true },
  "consultation.enter.title": {
    text: "ഒരു ട്രാൻസ്ക്രിപ്റ്റ് നൽകുക",
    reviewed: true,
  },
  "consultation.enter.toggle": {
    text: "ടൈപ്പ് ചെയ്യുക, അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക",
    reviewed: true,
  },
  "consultation.error.discard": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റ് ഒഴിവാക്കാനായില്ല.",
    reviewed: true,
  },
  "consultation.error.emptyParagraph": {
    text: "ഒരു ഖണ്ഡിക ശൂന്യമാണ്. വാചകം ചേർക്കുക, അല്ലെങ്കിൽ യഥാർഥ വാക്കുകൾ നിലനിർത്തുക.",
    reviewed: true,
  },
  "consultation.error.load": {
    text: "ഈ ട്രാൻസ്ക്രിപ്റ്റ് ലോഡ് ചെയ്യാനായില്ല.",
    reviewed: true,
  },
  "consultation.error.save": {
    text: "ഈ പതിപ്പ് സേവ് ചെയ്യാനായില്ല. നിങ്ങളുടെ മാറ്റങ്ങൾ ഇപ്പോഴും ഇവിടെയുണ്ട്.",
    reviewed: true,
  },
  "consultation.form.addError": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ചേർക്കാനായില്ല. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "consultation.form.demoLabel": { text: "ഡെമോ കൺസൾട്ടേഷൻ", reviewed: true },
  "consultation.form.language": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിന്റെ ഭാഷ",
    reviewed: true,
  },
  "consultation.form.source": { text: "ഉറവിടം", reviewed: true },
  "consultation.form.sourceDemo": {
    text: "സാമ്പിൾ കൺസൾട്ടേഷൻ",
    reviewed: true,
  },
  "consultation.form.sourceTyped": {
    text: "പറഞ്ഞത് ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഒട്ടിക്കുക",
    reviewed: true,
  },
  "consultation.form.submit": { text: "ട്രാൻസ്ക്രിപ്റ്റ് ചേർക്കുക", reviewed: true },
  "consultation.form.transcript": { text: "ട്രാൻസ്ക്രിപ്റ്റ്", reviewed: true },
  "consultation.goToToday": { text: "ഇന്നത്തേക്ക് പോകുക", reviewed: true },
  "consultation.group.followUp": { text: "തുടർപരിശോധന", reviewed: true },
  "consultation.group.medicineCourse": {
    text: "മരുന്നിന്റെ കോഴ്സ്",
    reviewed: true,
  },
  "consultation.group.medicines": { text: "മരുന്നുകൾ", reviewed: true },
  "consultation.group.nextSteps": { text: "അടുത്ത ഘട്ടങ്ങൾ", reviewed: true },
  "consultation.group.testToArrange": {
    text: "ഏർപ്പാടാക്കേണ്ട പരിശോധന",
    reviewed: true,
  },
  "consultation.item.followUp": { text: "തുടർപരിശോധന", reviewed: true },
  "consultation.item.measurement": { text: "അളവെടുക്കൽ ജോലി", reviewed: true },
  "consultation.item.medicine": { text: "മരുന്ന്", reviewed: true },
  "consultation.item.note": { text: "കുറിപ്പ്", reviewed: true },
  "consultation.keep.label": { text: "ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കുക", reviewed: true },
  "consultation.keep.offHint": {
    text: "ഓഫ്: പേജ് റീലോഡ് ചെയ്യുമ്പോഴോ വിട്ടുപോകുമ്പോഴോ ഒഴിവാക്കപ്പെടും.",
    reviewed: true,
  },
  "consultation.keep.onHint": {
    text: "നിങ്ങൾ ഒഴിവാക്കുന്നതുവരെ ഈ പ്രൊഫൈലിനായി സേവ് ചെയ്തിരിക്കും. എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "consultation.loadError": {
    text: "ട്രാൻസ്ക്രിപ്റ്റുകൾ ലോഡ് ചെയ്യാനായില്ല.",
    reviewed: true,
  },
  "consultation.loading": { text: "ലോഡ് ചെയ്യുന്നു.", reviewed: true },
  "consultation.more.toggle": { text: "മറ്റൊരു ഇനം ചേർക്കുക", reviewed: true },
  "consultation.question.add": { text: "ചോദ്യം ചേർക്കുക", reviewed: true },
  "consultation.question.back": {
    text: "കൺസൾട്ടേഷനിലേക്ക് മടങ്ങുക",
    reviewed: true,
  },
  "consultation.question.cancel": {
    text: "റെക്കോർഡിങ് റദ്ദാക്കുക",
    reviewed: true,
  },
  "consultation.question.full": {
    text: "{max} ചോദ്യങ്ങൾ ചേർത്തു.",
    reviewed: true,
  },
  "consultation.question.notice.added": {
    text: "ചോദ്യം സേവ് ചെയ്തു.",
    reviewed: true,
  },
  "consultation.question.notice.canceled": {
    text: "റെക്കോർഡിങ് റദ്ദാക്കി.",
    reviewed: true,
  },
  "consultation.question.notice.heard": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്ത ചോദ്യം പരിശോധിച്ച ശേഷം ചേർക്കുക.",
    reviewed: true,
  },
  "consultation.question.notice.removed": {
    text: "ചോദ്യം നീക്കി.",
    reviewed: true,
  },
  "consultation.question.notice.saveFailed": {
    text: "മാറ്റം സേവ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക.",
    reviewed: true,
  },
  "consultation.question.notice.transcribeFailed": {
    text: "ചോദ്യം ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യാനായില്ല. വീണ്ടും ശ്രമിക്കുക, അല്ലെങ്കിൽ ടൈപ്പ് ചെയ്യുക.",
    reviewed: true,
  },
  "consultation.question.notice.tryShorter": {
    text: "ചെറിയ ചോദ്യം പറയുക, അല്ലെങ്കിൽ ഇവിടെ ടൈപ്പ് ചെയ്യുക.",
    reviewed: true,
  },
  "consultation.question.paused": {
    text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി.",
    reviewed: true,
  },
  "consultation.question.preparing": {
    text: "നിങ്ങളുടെ ചോദ്യം തയ്യാറാക്കുന്നു.",
    reviewed: true,
  },
  "consultation.question.recording": {
    text: "നിങ്ങളുടെ ചോദ്യം റെക്കോർഡ് ചെയ്യുന്നു.",
    reviewed: true,
  },
  "consultation.question.remove": { text: "നീക്കുക", reviewed: true },
  "consultation.question.removeAria": {
    text: "ചോദ്യം {n} നീക്കുക",
    reviewed: true,
  },
  "consultation.question.saving": { text: "സേവ് ചെയ്യുന്നു…", reviewed: true },
  "consultation.question.speak": {
    text: "{language} ഭാഷയിൽ ചോദ്യം പറയുക",
    reviewed: true,
  },
  "consultation.question.speechHint": {
    text: "നിങ്ങൾ സംസാരിച്ചാൽ, അത് ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യാൻ Sva സ്പീച്ച് സേവനത്തിലേക്ക് റെക്കോർഡിങ് അയയ്ക്കും.",
    reviewed: true,
  },
  "consultation.question.stop": {
    text: "നിർത്തി ചോദ്യം ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.question.title": {
    text: "ഡോക്ടറോടുള്ള ചോദ്യങ്ങൾ",
    reviewed: true,
  },
  "consultation.question.yours": { text: "നിങ്ങളുടെ ചോദ്യം", reviewed: true },
  "consultation.record.again": {
    text: "വീണ്ടും റെക്കോർഡ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.record.announce.attesting": {
    text: "റെക്കോർഡ് ചെയ്യുന്നതിന് മുൻപ് എല്ലാവരും സമ്മതിച്ചെന്ന് ഉറപ്പാക്കുക.",
    reviewed: true,
  },
  "consultation.record.announce.cancelled": {
    text: "റെക്കോർഡിങ് റദ്ദാക്കി. ശബ്ദം ഒഴിവാക്കി.",
    reviewed: true,
  },
  "consultation.record.announce.done": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാർ.",
    reviewed: true,
  },
  "consultation.record.announce.error": {
    text: "റെക്കോർഡിങ് നിലച്ചു. സന്ദേശം കാണുക.",
    reviewed: true,
  },
  "consultation.record.announce.listening": {
    text: "റെക്കോർഡ് ചെയ്യുന്നു.",
    reviewed: true,
  },
  "consultation.record.announce.paused": {
    text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി.",
    reviewed: true,
  },
  "consultation.record.announce.requesting": {
    text: "മൈക്രോഫോൺ അനുമതിക്കായി കാത്തിരിക്കുന്നു.",
    reviewed: true,
  },
  "consultation.record.announce.stopping": {
    text: "റെക്കോർഡിങ് നിലച്ചു. ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു.",
    reviewed: true,
  },
  "consultation.record.announce.transcribing": {
    text: "നിങ്ങളുടെ ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു.",
    reviewed: true,
  },
  "consultation.record.cancel": { text: "റദ്ദാക്കുക", reviewed: true },
  "consultation.record.cancelAria": {
    text: "റദ്ദാക്കി ശബ്ദം ഒഴിവാക്കുക",
    reviewed: true,
  },
  "consultation.record.checkAgain": {
    text: "വീണ്ടും പരിശോധിക്കുക",
    reviewed: true,
  },
  "consultation.record.checking": {
    text: "സംസാരം തിരിച്ചറിയൽ പരിശോധിക്കുന്നു.",
    reviewed: true,
  },
  "consultation.record.consent.audio": { text: "ഓഡിയോ", reviewed: true },
  "consultation.record.consent.audioValue": {
    text: "ഈ പേജിന്റെ മെമ്മറിയിൽ മാത്രം, ട്രാൻസ്ക്രിപ്ഷന് ശേഷം ഒഴിവാക്കും. ഒരിക്കലും സേവ് ചെയ്യില്ല.",
    reviewed: true,
  },
  "consultation.record.consent.close": { text: "റദ്ദാക്കുക", reviewed: true },
  "consultation.record.consent.demoNote": {
    text: "നിങ്ങൾ ഉറപ്പാക്കിയ ശേഷം മാത്രമേ മൈക്രോഫോൺ അനുമതി ചോദിക്കൂ. ഇത് ഒരു ഡെമോ സമ്മതരേഖയാണ്, നിയമപരമായ തെളിവല്ല.",
    reviewed: true,
  },
  "consultation.record.consent.destination": {
    text: "ഓഡിയോ എവിടേക്ക് പോകുന്നു",
    reviewed: true,
  },
  "consultation.record.consent.destinationCloud": {
    text: "ഒരിക്കൽ മാത്രം Sarvam ക്ലൗഡിലേക്ക് (Sarvam AI, ഇന്ത്യ) അയയ്ക്കുന്നു. മറ്റൊരു സേവനത്തിലേക്കും അയയ്ക്കില്ല.",
    reviewed: true,
  },
  "consultation.record.consent.destinationLocal": {
    text: "ഒരിക്കൽ മാത്രം Sva സ്പീച്ച് സേവനത്തിലേക്ക് അയയ്ക്കുന്നു. മറ്റൊരു സേവനത്തിലേക്കും അയയ്ക്കില്ല.",
    reviewed: true,
  },
  "consultation.record.consent.eyebrow": {
    text: "റെക്കോർഡ് ചെയ്യുന്നതിന് മുൻപ്",
    reviewed: true,
  },
  "consultation.record.consent.heading": {
    text: "ഇവിടെയുള്ള എല്ലാവരും റെക്കോർഡ് ചെയ്യാൻ സമ്മതിക്കുന്നുണ്ടോ?",
    reviewed: true,
  },
  "consultation.record.consent.keepLabel": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കുക",
    reviewed: true,
  },
  "consultation.record.consent.language": {
    text: "ഈ സന്ദർശനത്തിൽ സംസാരിക്കുന്ന ഭാഷ",
    reviewed: true,
  },
  "consultation.record.consent.limit": { text: "പരിധി", reviewed: true },
  "consultation.record.consent.limitValue": {
    text: "2:00, അതിനുശേഷം നിലച്ച് ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യും",
    reviewed: true,
  },
  "consultation.record.consent.notNow": {
    text: "ഇപ്പോൾ വേണ്ട",
    reviewed: true,
  },
  "consultation.record.consent.profile": { text: "പ്രൊഫൈൽ", reviewed: true },
  "consultation.record.consent.purpose": { text: "ഉദ്ദേശ്യം", reviewed: true },
  "consultation.record.consent.purposeValue": {
    text: "നിങ്ങൾക്ക് പരിശോധിക്കാനും തിരുത്താനും കഴിയുന്ന ട്രാൻസ്ക്രിപ്റ്റ്",
    reviewed: true,
  },
  "consultation.record.consent.start": {
    text: "എല്ലാവരും സമ്മതിച്ചു, റെക്കോർഡ് തുടങ്ങുക",
    reviewed: true,
  },
  "consultation.record.discardAgain": {
    text: "ഒഴിവാക്കി വീണ്ടും റെക്കോർഡ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.record.failure.denied": {
    text: "മൈക്രോഫോൺ ആക്‌സസ് തടഞ്ഞിരിക്കുന്നു. റെക്കോർഡ് ചെയ്യാൻ, ബ്രൗസറിന്റെ സൈറ്റ് ക്രമീകരണങ്ങളിൽ ഈ സൈറ്റിന് മൈക്രോഫോൺ അനുവദിക്കുക, പിന്നെ വീണ്ടും റെക്കോർഡ് ചെയ്യുക തിരഞ്ഞെടുക്കുക. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.invalidReply": {
    text: "Sva അപ്രതീക്ഷിത മറുപടി അയച്ചു. ഒന്നും തുറന്നിട്ടില്ല.",
    reviewed: true,
  },
  "consultation.record.failure.noMic": {
    text: "പ്രവർത്തിക്കുന്ന മൈക്രോഫോൺ കണ്ടെത്തിയില്ല. ഒന്ന് കണക്ട് ചെയ്തിട്ടുണ്ടെന്നും മറ്റൊരു ആപ്പ് ഉപയോഗിക്കുന്നില്ലെന്നും ഉറപ്പാക്കുക. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.noSpeech": {
    text: "റെക്കോർഡിങ്ങിൽ സംസാരം കേട്ടില്ല. ശബ്ദം ഒഴിവാക്കി. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.recorder": {
    text: "റെക്കോർഡിങ് പരാജയപ്പെട്ടു, ഒന്നും സൂക്ഷിച്ചില്ല. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.rejected": {
    text: "ഈ റെക്കോർഡിങ് Sva-ക്ക് ഉപയോഗിക്കാനായില്ല. ശബ്ദം ഒഴിവാക്കി. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.tooLarge": {
    text: "റെക്കോർഡിങ് വളരെ വലുതായി, ഒഴിവാക്കി. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.tooLong": {
    text: "റെക്കോർഡിങ് 2 മിനിറ്റിൽ കൂടുതലായിരുന്നതിനാൽ ഒഴിവാക്കി. ചെറിയ ക്ലിപ്പ് റെക്കോർഡ് ചെയ്യുക. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.failure.unavailable": {
    text: "വോയ്സ് പ്രോസസിങ് ലഭ്യമല്ല. നിങ്ങളുടെ സേവ് ചെയ്ത രേഖകൾ ഇപ്പോഴും ഈ ഉപകരണത്തിലുണ്ട്.",
    reviewed: true,
  },
  "consultation.record.failure.unsupported": {
    text: "ഈ ബ്രൗസറിന് ഇവിടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യാനാകില്ല. റെക്കോർഡിങ്ങിന് സുരക്ഷിത കണക്ഷനിലുള്ള പുതിയ ബ്രൗസർ വേണം. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.openFailed": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കാനായില്ല. ഒന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "consultation.record.openInvalid": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കാനായില്ല. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.pause": {
    text: "താൽക്കാലികമായി നിർത്തുക",
    reviewed: true,
  },
  "consultation.record.prepareQuestions": {
    text: "ഡോക്ടറോടുള്ള ചോദ്യങ്ങൾ തയ്യാറാക്കുക",
    reviewed: true,
  },
  "consultation.record.questionsCount": {
    text: "ഡോക്ടറോടുള്ള ചോദ്യങ്ങൾ ({n})",
    reviewed: true,
  },
  "consultation.record.resume": { text: "തുടരുക", reviewed: true },
  "consultation.record.start": { text: "റെക്കോർഡ് തുടങ്ങുക", reviewed: true },
  "consultation.record.status.autoStopped": {
    text: "2:00 പരിധിയിൽ റെക്കോർഡിങ് നിലച്ചു. ഇതിന് 2 മിനിറ്റ് വരെ എടുക്കാം.",
    reviewed: true,
  },
  "consultation.record.status.left": {
    text: "{left} ബാക്കി. റെക്കോർഡിങ് അവസാനിക്കുമ്പോൾ നിങ്ങളുടെ ട്രാൻസ്ക്രിപ്റ്റ് വരും.",
    reviewed: true,
  },
  "consultation.record.status.limitOf": {
    text: "{limit} ൽ",
    reviewed: true,
  },
  "consultation.record.status.paused": {
    text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി",
    reviewed: true,
  },
  "consultation.record.status.preparing": {
    text: "നിങ്ങളുടെ ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു",
    reviewed: true,
  },
  "consultation.record.status.recording": {
    text: "റെക്കോർഡ് ചെയ്യുന്നു",
    reviewed: true,
  },
  "consultation.record.status.takeUp": {
    text: "ഇതിന് 2 മിനിറ്റ് വരെ എടുക്കാം.",
    reviewed: true,
  },
  "consultation.record.status.waiting": {
    text: "മൈക്രോഫോൺ അനുമതിക്കായി കാത്തിരിക്കുന്നു",
    reviewed: true,
  },
  "consultation.record.stop": {
    text: "നിർത്തി ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.record.sttOff": {
    text: "സംസാരം തിരിച്ചറിയൽ ഇപ്പോൾ ലഭ്യമല്ല, അതിനാൽ റെക്കോർഡിങ് ഓഫാണ്. ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.sttOffWith": {
    text: "സംസാരം തിരിച്ചറിയൽ ഇപ്പോൾ ലഭ്യമല്ല, അതിനാൽ റെക്കോർഡിങ് ഓഫാണ്. {status} ട്രാൻസ്ക്രിപ്റ്റ് സ്വമേധയാ ചേർക്കാൻ ടൈപ്പ് ചെയ്യുക അല്ലെങ്കിൽ ഡെമോ ഉപയോഗിക്കുക തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.record.title": {
    text: "കൺസൾട്ടേഷൻ റെക്കോർഡ് ചെയ്യുക",
    reviewed: true,
  },
  "consultation.record.tryAgain": { text: "വീണ്ടും ശ്രമിക്കുക", reviewed: true },
  "consultation.retention.discarded": {
    text: "സൂക്ഷിച്ചിട്ടില്ല: പേജ് റീലോഡ് ചെയ്യുമ്പോഴോ വിട്ടുപോകുമ്പോഴോ ഒഴിവാക്കും",
    reviewed: true,
  },
  "consultation.retention.kept": {
    text: "ഈ ഉപകരണത്തിൽ സൂക്ഷിച്ചിരിക്കുന്നു, എൻക്രിപ്റ്റ് ചെയ്തിട്ടില്ല",
    reviewed: true,
  },
  "consultation.review.count": {
    one: "{count} ഇനം പരിശോധിക്കുക",
    other: "{count} ഇനങ്ങൾ പരിശോധിക്കുക",
    reviewed: true,
  },
  "consultation.review.followUpNext": {
    text: "അടുത്തതായി തുടർപരിശോധന പരിശോധിക്കുക",
    reviewed: true,
  },
  "consultation.review.medicine": {
    text: "മരുന്ന് പരിശോധിക്കുക",
    reviewed: true,
  },
  "consultation.review.needed": {
    text: "നിങ്ങളുടെ പരിശോധന ആവശ്യമാണ്",
    reviewed: true,
  },
  "consultation.review.overview": { text: "അവലോകനം", reviewed: true },
  "consultation.review.play": { text: "ചോദ്യം പ്ലേ ചെയ്യുക", reviewed: true },
  "consultation.review.questionsTitle": {
    text: "നിങ്ങളുടെ ചോദ്യങ്ങൾ",
    reviewed: true,
  },
  "consultation.review.readAloud": {
    text: "എന്റെ ചോദ്യം ഉറക്കെ വായിക്കുക",
    reviewed: true,
  },
  "consultation.review.stopReading": { text: "വായന നിർത്തുക", reviewed: true },
  "consultation.review.tabsAria": {
    text: "അവലോകന വിഭാഗങ്ങൾ",
    reviewed: true,
  },
  "consultation.review.title": { text: "സന്ദർശന പരിശോധന", reviewed: true },
  "consultation.review.updateFailed": {
    text: "ആ ചോദ്യം അപ്‌ഡേറ്റ് ചെയ്യാനായില്ല. ട്രാൻസ്ക്രിപ്റ്റ് വീണ്ടും തുറന്ന് ശ്രമിക്കുക.",
    reviewed: true,
  },
  "consultation.revision": { text: "പതിപ്പ് {n}", reviewed: true },
  "consultation.revision.history": { text: "പതിപ്പ് ചരിത്രം", reviewed: true },
  "consultation.revision.meta": {
    text: "പതിപ്പ് {latest}-ൽ {shown} · സേവ് ചെയ്തത് {time}",
    reviewed: true,
  },
  "consultation.revision.metaOriginal": {
    text: "പതിപ്പ് {latest}-ൽ {shown} · യഥാർഥ ഉറവിടം · സേവ് ചെയ്തത് {time}",
    reviewed: true,
  },
  "consultation.revision.original": {
    text: "പതിപ്പ് {n} · യഥാർഥം",
    reviewed: true,
  },
  "consultation.saved.delete": {
    text: "ഈ കൺസൾട്ടേഷൻ ഒഴിവാക്കുക",
    reviewed: true,
  },
  "consultation.saved.empty": {
    text: "{name}-ന് ഇതുവരെ സേവ് ചെയ്ത ട്രാൻസ്ക്രിപ്റ്റുകളൊന്നുമില്ല. ഒന്ന് ചേർക്കുമ്പോൾ “ഈ ഉപകരണത്തിൽ സൂക്ഷിക്കുക” ഓൺ ചെയ്യുക.",
    reviewed: true,
  },
  "consultation.saved.meta": {
    text: "{retention} · അപ്‌ഡേറ്റ് ചെയ്തത് {time}",
    reviewed: true,
  },
  "consultation.saved.title": {
    text: "സേവ് ചെയ്ത ട്രാൻസ്ക്രിപ്റ്റുകൾ",
    reviewed: true,
  },
  "consultation.source.cloud": {
    text: "റെക്കോർഡിങ്, Sarvam (ക്ലൗഡ്) ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്തത്",
    reviewed: true,
  },
  "consultation.source.fixture": {
    text: "ഉദാഹരണ കൺസൾട്ടേഷൻ",
    reviewed: true,
  },
  "consultation.source.local": {
    text: "റെക്കോർഡിങ്, Sva ട്രാൻസ്ക്രിപ്റ്റ് ചെയ്തത്",
    reviewed: true,
  },
  "consultation.source.manual": { text: "സ്വമേധയാ നൽകിയത്", reviewed: true },
  "consultation.speaker.doctor": { text: "ഡോക്ടർ", reviewed: true },
  "consultation.speaker.labeled": {
    text: "{who} (നിങ്ങൾ അടയാളപ്പെടുത്തിയത്)",
    reviewed: true,
  },
  "consultation.speaker.patient": { text: "രോഗി", reviewed: true },
  "consultation.speaker.unknown": {
    text: "അജ്ഞാത സംസാരിക്കുന്നയാൾ",
    reviewed: true,
  },
  "consultation.storageUnavailable": {
    text: "ഈ ബ്രൗസറിന് ലോക്കൽ സ്റ്റോറേജ് തുറക്കാനായില്ല. സാധാരണ (സ്വകാര്യമല്ലാത്ത) വിൻഡോ പരീക്ഷിക്കുക.",
    reviewed: true,
  },
  "consultation.summary.added": {
    text: "ചെക്ക്‌ലിസ്റ്റിൽ ചേർത്തു",
    reviewed: true,
  },
  "consultation.summary.confirm": {
    text: "ഉറപ്പാക്കി ചേർക്കുക",
    reviewed: true,
  },
  "consultation.summary.confirmAria": {
    text: "ഡോക്ടറുടെ നിർദേശം ഉറപ്പാക്കി ചേർക്കുക: {text}",
    reviewed: true,
  },
  "consultation.summary.confirmSpeaker": {
    text: "സേവ് ചെയ്യുന്നതിന് മുൻപ് ഇത് ആരാണ് പറഞ്ഞതെന്ന് ഉറപ്പാക്കുക",
    reviewed: true,
  },
  "consultation.summary.finding": {
    text: "പ്രധാന വാക്യങ്ങൾ കണ്ടെത്തുന്നു…",
    reviewed: true,
  },
  "consultation.summary.none": {
    text: "വ്യക്തമായ പ്രധാന ഭാഗങ്ങളൊന്നും കണ്ടെത്തിയില്ല.",
    reviewed: true,
  },
  "consultation.summary.openTranscript": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കുക",
    reviewed: true,
  },
  "consultation.summary.taskFailed": {
    text: "ജോലി ചേർക്കാനായില്ല. സന്ദർശനങ്ങളിലെ നിങ്ങളുടെ ചെക്ക്‌ലിസ്റ്റ് പരിശോധിക്കുക.",
    reviewed: true,
  },
  "consultation.summary.taskSaved": {
    text: "അടുത്ത സന്ദർശനത്തിന് മുൻപുള്ളതിൽ ജോലി ചേർത്തു.",
    reviewed: true,
  },
  "consultation.summary.tasksHint": {
    text: "ഡോക്ടർ ഈ വാക്കുകൾ അതേപടി നിങ്ങളുടെ ചെക്ക്‌ലിസ്റ്റിൽ ചേർക്കാൻ നിർദേശിച്ചതാണെന്ന് ഉറപ്പാക്കുക.",
    reviewed: true,
  },
  "consultation.summary.tasksTitle": {
    text: "അടുത്ത സന്ദർശനത്തിനുള്ള നിർദിഷ്ട ജോലികൾ",
    reviewed: true,
  },
  "consultation.summary.title": { text: "സന്ദർശന സംഗ്രഹം", reviewed: true },
  "consultation.summary.unavailable": {
    text: "സംഗ്രഹം ലഭ്യമല്ല. ട്രാൻസ്ക്രിപ്റ്റ് ഇപ്പോഴും തുറക്കാം.",
    reviewed: true,
  },
  "consultation.task.added": {
    text: "അടുത്ത സന്ദർശനത്തിന് മുൻപുള്ളതിൽ ചേർത്തു.",
    reviewed: true,
  },
  "consultation.task.addSelected": {
    text: "തിരഞ്ഞെടുത്ത വാക്കുകൾ സന്ദർശന ചെക്ക്‌ലിസ്റ്റിൽ ചേർക്കുക",
    reviewed: true,
  },
  "consultation.task.failed": {
    text: "ജോലി ചേർക്കാനായില്ല. സന്ദർശനങ്ങളിലെ പട്ടിക പരിശോധിക്കുക.",
    reviewed: true,
  },
  "consultation.task.select": {
    text: "ഡോക്ടർ എന്ന് അടയാളപ്പെടുത്തിയ ഒരു ഖണ്ഡികയിൽ നിന്ന് 300 അക്ഷരം വരെ തിരഞ്ഞെടുക്കുക.",
    reviewed: true,
  },
  "consultation.transcript.backLatest": {
    text: "ഏറ്റവും പുതിയ പതിപ്പിലേക്ക് മടങ്ങുക",
    reviewed: true,
  },
  "consultation.transcript.loading": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് ലോഡ് ചെയ്യുന്നു.",
    reviewed: true,
  },
  "consultation.transcript.title": { text: "ട്രാൻസ്ക്രിപ്റ്റ്", reviewed: true },
  "consultation.visit.open": { text: "മുഴുവൻ സന്ദർശനവും റെക്കോർഡ് ചെയ്യുക", reviewed: false },
  "consultation.visit.title": { text: "മുഴുവൻ സന്ദർശനവും റെക്കോർഡ് ചെയ്യുക", reviewed: false },
  "consultation.visit.onDevice": { text: "ഓഡിയോ ഈ ഉപകരണത്തിൽ തന്നെ തുടരും", reviewed: false },
  "consultation.visit.onDeviceShort": { text: "ഈ ഉപകരണത്തിൽ", reviewed: false },
  "consultation.visit.spaceLeft": { text: "ഏകദേശം {n} മിനിറ്റിനുള്ള സ്ഥലം ബാക്കിയുണ്ട്", reviewed: false },
  "consultation.visit.languagePrompt": { text: "ഈ സന്ദർശനത്തിൽ സംസാരിക്കുന്ന ഭാഷ തിരഞ്ഞെടുക്കുക", reviewed: false },
  "consultation.visit.consentPrompt": { text: "തുടങ്ങുന്നതിന് മുൻപ് മുറിയിലുള്ള എല്ലാവരോടും ചോദിക്കുക", reviewed: false },
  "consultation.visit.agree": { text: "മുറിയിലുള്ള എല്ലാവരും റെക്കോർഡ് ചെയ്യാൻ സമ്മതിച്ചു", reviewed: false },
  "consultation.visit.joined": { text: "ഒരാൾ കൂടി വന്നു", reviewed: false },
  "consultation.visit.joinedPrompt": { text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി. പുതിയ ആളോടും ചോദിക്കുക.", reviewed: false },
  "consultation.visit.stop": { text: "നിർത്തുക", reviewed: false },
  "consultation.visit.discard": { text: "ഒഴിവാക്കുക", reviewed: false },
  "consultation.visit.discardConfirm": { text: "{time}-ലെ {length} ദൈർഘ്യമുള്ള റെക്കോർഡിങ് ഒഴിവാക്കണോ? അതിന്റെ ഓഡിയോ ഈ ഉപകരണത്തിൽ നിന്ന് ഇല്ലാതാക്കും.", reviewed: false },
  "consultation.visit.discardYes": { text: "റെക്കോർഡിങ് ഒഴിവാക്കുക", reviewed: false },
  "consultation.visit.closeHint": { text: "അടയ്ക്കാൻ, നിർത്തുക അല്ലെങ്കിൽ ഒഴിവാക്കുക അമർത്തുക.", reviewed: false },
  "consultation.visit.lowStorage": { text: "താൽക്കാലികമായി നിർത്തി: ഉപകരണത്തിൽ സ്ഥലം കുറവാണ്. സ്ഥലം ഒഴിച്ച് തുടരുക, അല്ലെങ്കിൽ നിർത്തുക അമർത്തുക.", reviewed: false },
  "consultation.visit.saveError": { text: "താൽക്കാലികമായി നിർത്തി: ഓഡിയോ സേവ് ചെയ്യാനായില്ല. സേവ് ആയത് സൂക്ഷിക്കാൻ നിർത്തുക അമർത്തുക.", reviewed: false },
  "consultation.visit.saved": { text: "ഈ ഉപകരണത്തിൽ സേവ് ചെയ്തു: {length}", reviewed: false },
  "consultation.visit.done": { text: "പൂർത്തിയായി", reviewed: false },
  "consultation.visit.failure.denied": { text: "മൈക്രോഫോൺ അനുമതി തടഞ്ഞിരിക്കുന്നു. ബ്രൗസർ സെറ്റിങ്സിൽ ഈ സൈറ്റിന് മൈക്രോഫോൺ അനുവദിച്ച് വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "consultation.visit.failure.noMic": { text: "പ്രവർത്തിക്കുന്ന മൈക്രോഫോൺ കണ്ടെത്തിയില്ല. ഒന്ന് ബന്ധിപ്പിച്ച് വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "consultation.visit.failure.unsupported": { text: "ഈ ബ്രൗസറിന് ഇവിടെ ഓഡിയോ റെക്കോർഡ് ചെയ്യാനാവില്ല. സുരക്ഷിത കണക്ഷനിൽ പുതിയ ബ്രൗസർ ഉപയോഗിക്കുക.", reviewed: false },
  "consultation.visit.failure.noSpace": { text: "ഉപകരണത്തിൽ വേണ്ടത്ര സ്ഥലമില്ല. സ്ഥലം ഒഴിച്ച് വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "consultation.visit.failure.storage": { text: "ഓഡിയോ സേവ് ചെയ്യാനായില്ല. ഇതിനകം സേവ് ആയത് സന്ദർശന റെക്കോർഡിങ്ങുകളിലുണ്ട്.", reviewed: false },
  "consultation.visit.failure.interrupted": { text: "റെക്കോർഡിങ് തടസ്സപ്പെട്ടു. ഇതിനകം സേവ് ആയത് സന്ദർശന റെക്കോർഡിങ്ങുകളിലുണ്ട്.", reviewed: false },
  "consultation.visit.listTitle": { text: "സന്ദർശന റെക്കോർഡിങ്ങുകൾ", reviewed: false },
  "consultation.visit.recover.title": { text: "അപൂർണ്ണമായ സന്ദർശനം · {time}", reviewed: false },
  "consultation.visit.recover.length": { text: "റെക്കോർഡ് ചെയ്തത്: {length}", reviewed: false },
  "consultation.visit.recover.continue": { text: "റെക്കോർഡിങ് തുടരുക", reviewed: false },
  "consultation.visit.recover.finish": { text: "ഇതുവരെ ഉള്ളത് സൂക്ഷിച്ച് അവസാനിപ്പിക്കുക", reviewed: false },
  "consultation.visit.recover.paused": { text: "റെക്കോർഡിങ് താൽക്കാലികമായി നിർത്തി.", reviewed: false },
  "consultation.visit.recover.background": { text: "ആപ്പ് പശ്ചാത്തലത്തിലേക്ക് മാറി.", reviewed: false },
  "consultation.visit.recover.interrupted": { text: "ശബ്ദം തടസ്സപ്പെട്ടു.", reviewed: false },
  "consultation.visit.recover.storage": { text: "സംഭരണ സ്ഥലം കുറവായിരുന്നു.", reviewed: false },
  "consultation.visit.recover.joined": { text: "സന്ദർശനത്തിനിടെ ഒരാൾ കൂടി ചേർന്നു.", reviewed: false },
  "consultation.visit.recover.crashed": { text: "റെക്കോർഡിങ് അപ്രതീക്ഷിതമായി അവസാനിച്ചു.", reviewed: false },
  "consultation.visit.recover.mic": { text: "മൈക്രോഫോൺ വിച്ഛേദിക്കപ്പെട്ടു.", reviewed: false },
  "consultation.visit.recover.error": { text: "റെക്കോർഡിങ് പുതുക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "consultation.visit.gaps": { one: "{count} വിടവ്", other: "{count} വിടവുകൾ", reviewed: false },
  "consultation.visit.audioDeleted": { text: "ഓഡിയോ ഇല്ലാതാക്കി", reviewed: false },
  "consultation.visit.play": { text: "പ്ലേ ചെയ്യുക", reviewed: false },
  "consultation.visit.close": { text: "അടയ്ക്കുക", reviewed: false },
  "consultation.visit.part": { text: "ഭാഗം {n}/{total}", reviewed: false },
  "consultation.visit.deleteAudio": { text: "ഓഡിയോ ഇല്ലാതാക്കുക", reviewed: false },
  "consultation.visit.deleteRecording": { text: "റെക്കോർഡിങ് ഇല്ലാതാക്കുക", reviewed: false },
  "consultation.visit.confirmAudio": { text: "{time}-ലെ റെക്കോർഡിങ്ങിന്റെ ഓഡിയോ ഇല്ലാതാക്കണോ? തീയതിയും ദൈർഘ്യവും വിടവുകളും നിലനിൽക്കും.", reviewed: false },
  "consultation.visit.confirmRecording": { text: "{time}-ലെ റെക്കോർഡിങ് ഇല്ലാതാക്കണോ? ഇത് തിരികെ എടുക്കാനാവില്ല.", reviewed: false },
  "consultation.visit.playError": { text: "ഈ റെക്കോർഡിങ് പ്ലേ ചെയ്യാനായില്ല.", reviewed: false },
  "consultation.visit.actionError": { text: "അത് ഇല്ലാതാക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "consultation.remote.title": { text: "ഒരു പുറത്തുള്ള സേവനവുമായി താരതമ്യം ചെയ്യുക", reviewed: false },
  "consultation.remote.body": { text: "ക്രമീകരണങ്ങളിൽ നിങ്ങൾ പുറത്തുള്ള എക്സ്ട്രാക്ഷൻ ഓണാക്കി. ഈ സന്ദർശനത്തിന്, ഉപകരണത്തിൽ നിന്ന് എന്തെങ്കിലും പോകുന്നതിന് മുമ്പ് അയയ്ക്കുന്നത് കൃത്യമായി കാണുക.", reviewed: false },
  "consultation.remote.open": { text: "അയയ്ക്കുന്നത് മുൻകൂട്ടി കാണുക", reviewed: false },
  "consultation.remote.previewTitle": { text: "നിർദ്ദേശങ്ങൾക്കായി ഈ സന്ദർശനം അയയ്ക്കണോ?", reviewed: false },
  "consultation.remote.where": { text: "എവിടെ", reviewed: false },
  "consultation.remote.outside": { text: "പുറത്തുള്ള സേവനദാതാവ്", reviewed: false },
  "consultation.remote.recipient": { text: "സ്വീകർത്താവ്", reviewed: false },
  "consultation.remote.sent": { text: "അയയ്ക്കുന്നത്", reviewed: false },
  "consultation.remote.sentText": { text: "താഴെയുള്ള വാചകം മാത്രം, ട്രാൻസ്ക്രിപ്റ്റ് പതിപ്പ് {n}-ൽ നിന്ന്. ഓഡിയോ, പേര്, മറ്റ് രേഖകൾ ഇല്ല.", reviewed: false },
  "consultation.remote.textLabel": { text: "അയയ്ക്കുന്ന വാചകം", reviewed: false },
  "consultation.remote.notNow": { text: "ഇപ്പോൾ വേണ്ട", reviewed: false },
  "consultation.remote.send": { text: "അയയ്ക്കുക", reviewed: false },
  "consultation.remote.sending": { text: "പുറത്തുള്ള സേവനത്തിനായി കാത്തിരിക്കുന്നു. ഇവിടെയുള്ള നിങ്ങളുടെ പരിശോധന മാറിയിട്ടില്ല.", reviewed: false },
  "consultation.remote.failed": { text: "പുറത്തുള്ള സേവനം മറുപടി നൽകിയില്ല. ഒന്നും മാറ്റിയിട്ടില്ല, ഈ ഉപകരണത്തിലെ നിർദ്ദേശങ്ങൾ ഇപ്പോഴും പ്രവർത്തിക്കുന്നു.", reviewed: false },
  "consultation.remote.unavailable": { text: "നിങ്ങൾ തിരഞ്ഞെടുത്ത സേവനം ഇപ്പോൾ ലഭ്യമല്ല. ഒന്നും അയച്ചില്ല.", reviewed: false },
  "consultation.remote.compareNote": { text: "ഇവ സന്ദർശനത്തിലെ വാക്കുകളുമായി താരതമ്യം ചെയ്യുക. ഒന്നും സ്ഥിരീകരിക്കുകയോ സംരക്ഷിക്കുകയോ ചെയ്തിട്ടില്ല; ഉപയോഗിക്കുന്നതിന് മുമ്പ് പരിശോധനയിൽ ഓരോ ഫീൽഡും പരിശോധിക്കുക.", reviewed: false },
  "consultation.remote.local": { text: "ഈ ഉപകരണത്തിൽ", reviewed: false },
  "consultation.remote.from": { text: "{provider}-ൽ നിന്ന്", reviewed: false },
  "consultation.remote.none": { text: "നിർദ്ദേശങ്ങളൊന്നുമില്ല.", reviewed: false },
  "consultation.remote.unverified": { text: "സ്ഥിരീകരിച്ചിട്ടില്ല", reviewed: false },
  "consultation.remote.kind.medication": { text: "മരുന്ന്", reviewed: false },
  "consultation.remote.kind.followUp": { text: "ഫോളോ-അപ്പ്", reviewed: false },
  "consultation.remote.kind.measurement": { text: "അളവ്", reviewed: false },
  "consultation.remote.kind.note": { text: "കുറിപ്പ്", reviewed: false },
  "consultation.remote.dropped": { one: "{count} പുറത്തുള്ള നിർദ്ദേശം സന്ദർശനത്തിലെ വാക്കുകളുമായി ഒത്തുപോയില്ല, കാണിച്ചില്ല.", other: "{count} പുറത്തുള്ള നിർദ്ദേശങ്ങൾ സന്ദർശനത്തിലെ വാക്കുകളുമായി ഒത്തുപോയില്ല, കാണിച്ചില്ല.", reviewed: false },
  "consultation.cloud.title": { text: "റെക്കോർഡിംഗിന്റെ ക്ലൗഡ് ട്രാൻസ്ക്രിപ്റ്റ്", reviewed: false },
  "consultation.cloud.body": { text: "രണ്ടാമതൊരു ട്രാൻസ്ക്രിപ്റ്റിനായി ഈ സന്ദർശനത്തിന്റെ റെക്കോർഡിംഗ് ക്രമീകരണങ്ങളിൽ നിങ്ങൾ ഓണാക്കിയ സേവനത്തിലേക്ക് അയയ്ക്കാം. ഈ ഉപകരണത്തിലെ ട്രാൻസ്ക്രിപ്റ്റും റെക്കോർഡിംഗും അതേപടി തുടരും.", reviewed: false },
  "consultation.cloud.open": { text: "അയയ്ക്കുന്നത് എന്താണെന്ന് മുൻകൂട്ടി കാണുക", reviewed: false },
  "consultation.cloud.previewTitle": { text: "സന്ദർശന റെക്കോർഡിംഗ് അയയ്ക്കുക", reviewed: false },
  "consultation.cloud.sentAudio": { text: "സന്ദർശന റെക്കോർഡിംഗ്, {length} ദൈർഘ്യം", reviewed: false },
  "consultation.cloud.deleting": { text: "നീക്കം ചെയ്യൽ", reviewed: false },
  "consultation.cloud.deletingValue": { text: "ജോലി റദ്ദാക്കാനോ നീക്കം ചെയ്യാനോ ഈ സേവനം Sva-യെ അനുവദിച്ചേക്കില്ല. കഴിയില്ലെങ്കിൽ, സ്വന്തം സംഭരണ കാലത്തേക്ക് അത് റെക്കോർഡിംഗ് സൂക്ഷിക്കും.", reviewed: false },
  "consultation.cloud.keeps": { text: "Sva സെർവർ റെക്കോർഡിംഗ് കൈമാറുക മാത്രം ചെയ്യുന്നു, പകർപ്പ് സൂക്ഷിക്കുന്നില്ല. നിങ്ങൾ ചേർക്കാൻ തീരുമാനിക്കുന്നതുവരെ ട്രാൻസ്ക്രിപ്റ്റിൽ ഒന്നും ചേർക്കില്ല.", reviewed: false },
  "consultation.cloud.progress": { text: "ഭാഗം {part} / {total}.", reviewed: false },
  "consultation.cloud.state.uploading": { text: "റെക്കോർഡിംഗ് അയയ്ക്കുന്നു.", reviewed: false },
  "consultation.cloud.state.queued": { text: "സേവനത്തിൽ കാത്തിരിക്കുന്നു.", reviewed: false },
  "consultation.cloud.state.running": { text: "ട്രാൻസ്ക്രിപ്റ്റ് തയ്യാറാക്കുന്നു.", reviewed: false },
  "consultation.cloud.cancel": { text: "റദ്ദാക്കുക", reviewed: false },
  "consultation.cloud.resultTitle": { text: "{provider}-ൽ നിന്നുള്ള ട്രാൻസ്ക്രിപ്റ്റ്", reviewed: false },
  "consultation.cloud.resultNote": { text: "സംസാരിച്ചവരുടെ പേരുകൾ നൽകിയിട്ടില്ല. ഓരോ ഖണ്ഡികയും ഒരാൾ സംസാരിച്ച ഒരു ഊഴമാണ്. ആശ്രയിക്കുന്നതിന് മുമ്പ് റെക്കോർഡിംഗുമായി ഒത്തുനോക്കുക.", reviewed: false },
  "consultation.cloud.turn": { text: "ഊഴം {n}", reviewed: false },
  "consultation.cloud.importNote": { text: "ചേർത്താൽ ഒരു പുതിയ പതിപ്പ് ഉണ്ടാകും. ഇപ്പോഴത്തെ ട്രാൻസ്ക്രിപ്റ്റ് തുറക്കാൻ കഴിയുന്ന പഴയ പതിപ്പായി തുടരും.", reviewed: false },
  "consultation.cloud.import": { text: "പുതിയ പതിപ്പായി ചേർക്കുക", reviewed: false },
  "consultation.cloud.discard": { text: "ചേർക്കേണ്ട", reviewed: false },
  "consultation.cloud.importing": { text: "പുതിയ പതിപ്പ് ചേർക്കുന്നു.", reviewed: false },
  "consultation.cloud.imported": { text: "പുതിയ പതിപ്പായി ചേർത്തു. പഴയ പതിപ്പും റെക്കോർഡിംഗും സൂക്ഷിച്ചിട്ടുണ്ട്.", reviewed: false },
  "consultation.cloud.stopped": { text: "സന്ദർശന റെക്കോർഡിംഗുകൾ ഓഫ് ചെയ്തതിനാലോ പ്രൊഫൈൽ മാറിയതിനാലോ നിർത്തി. ഒന്നും ചേർത്തില്ല.", reviewed: false },
  "consultation.cloud.cancelled": { text: "റദ്ദാക്കി. ഒന്നും ചേർത്തില്ല.", reviewed: false },
  "consultation.cloud.changed": { text: "ഇത് നടക്കുന്നതിനിടെ ട്രാൻസ്ക്രിപ്റ്റ് മാറിയതിനാൽ ഒന്നും ചേർത്തില്ല. വീണ്ടും അയയ്ക്കാം.", reviewed: false },
  "consultation.cloud.unavailable": { text: "നിങ്ങൾ ഓണാക്കിയ സേവനം ഇപ്പോൾ ലഭ്യമല്ല. പിന്നീട് ശ്രമിക്കുക.", reviewed: false },
  "consultation.cloud.deletion.requested": { text: "റെക്കോർഡിംഗ് നീക്കം ചെയ്യുമെന്ന് സേവനം പറയുന്നു.", reviewed: false },
  "consultation.cloud.deletion.not_supported": { text: "സേവനത്തിന് ജോലി നീക്കം ചെയ്യാൻ കഴിയില്ല, അതിനാൽ സ്വന്തം സംഭരണ കാലത്തേക്ക് റെക്കോർഡിംഗ് സൂക്ഷിക്കും.", reviewed: false },
  "consultation.cloud.deletion.unknown": { text: "സേവനം റെക്കോർഡിംഗ് നീക്കം ചെയ്തോ എന്ന് Sva-ക്ക് ഉറപ്പിക്കാനായില്ല.", reviewed: false },
  "consultation.cloud.fail.unavailable": { text: "ഈ സേവനത്തിന് ഇപ്പോൾ സന്ദർശന റെക്കോർഡിംഗുകൾ സ്വീകരിക്കാൻ കഴിയില്ല. ഒന്നും ചേർത്തില്ല.", reviewed: false },
  "consultation.cloud.fail.too_large": { text: "ഈ റെക്കോർഡിംഗ് സേവനത്തിന് വളരെ വലുതാണ്. ഒന്നും ചേർത്തില്ല.", reviewed: false },
  "consultation.cloud.fail.locale": { text: "ഈ സന്ദർശനത്തിന്റെ ഭാഷ സേവനം പിന്തുണയ്ക്കുന്നില്ല. ഒന്നും ചേർത്തില്ല.", reviewed: false },
  "consultation.cloud.fail.expired": { text: "ജോലി പൂർത്തിയാകുന്നതിന് മുമ്പ് അവസാനിച്ചു. ഒന്നും ചേർത്തില്ല. വീണ്ടും അയയ്ക്കാം.", reviewed: false },
  "consultation.cloud.fail.failed": { text: "ക്ലൗഡ് ട്രാൻസ്ക്രിപ്റ്റ് പൂർത്തിയായില്ല. ഒന്നും ചേർത്തില്ല. വീണ്ടും അയയ്ക്കാം.", reviewed: false },
  // English until native review.
  "consultation.voice.consent": { text: "I'll record this visit, send the recording to the Sva server to write it down, and keep it on this phone until you review it. OK?", reviewed: false },
  "consultation.voice.consentCloud": { text: "I'll record this visit, send the recording through the Sva server to Sarvam to write it down, and keep it on this phone until you review it. OK?", reviewed: false },
  "consultation.voice.placeServer": { text: "Sva server", reviewed: false },
  "consultation.voice.placeCloud": { text: "Sva server, then Sarvam", reviewed: false },
  "consultation.voice.started": { text: "Recording. Say: we're done, when you finish.", reviewed: false },
  "consultation.voice.startedShort": { text: "Recording, up to two minutes. Say: we're done, when you finish.", reviewed: false },
  "consultation.voice.still": { text: "Still recording. Say: we're done, when you finish.", reviewed: false },
  "consultation.voice.warn": { text: "Twenty seconds of recording left.", reviewed: false },
  "consultation.voice.limit": { text: "Recording stopped at the time limit. Say: we're done.", reviewed: false },
  "consultation.voice.refused": { text: "Nothing was recorded. You can type what the doctor said instead.", reviewed: false },
  "consultation.voice.failed": { text: "I could not record or transcribe this visit. You can try a sample consultation instead.", reviewed: false },
  "consultation.voice.heard": { text: "Medicines heard: {n}. Let's check them together.", reviewed: false },
  "consultation.voice.noSuggestions": { text: "The transcript is saved. Let's read it together.", reviewed: false },
  "consultation.voice.sampleNote": { text: "This is a sample, not your visit.", reviewed: false },
  "consultation.resume.title": { text: "You have a visit to review", reviewed: false },
  "consultation.resume.open": { text: "Review visit", reviewed: false },
  "consultation.resume.done": { text: "Mark as reviewed", reviewed: false },
  "consultation.sample.use": { text: "Use a sample consultation", reviewed: false },
  "consultation.sample.failed": { text: "The sample could not be opened. Try again.", reviewed: false },
};
