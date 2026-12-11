import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuAnswer";

export const ml: FeatureCatalog<K>["ml"] = {
  "ayu.answer.doseChange": {
    text: "നിങ്ങളുടെ സ്ഥിരീകരിച്ച പരിചരണ പദ്ധതി എനിക്ക് വായിക്കാം, പക്ഷേ ഡോസ് മാറ്റാനോ മരുന്ന് നിർത്താനോ കഴിയില്ല. മാറ്റത്തിന് ഡോക്ടറും സ്ഥിരീകരിച്ച കുറിപ്പടിയും വേണം. ദയവായി ഡോക്ടറെയോ ഫാർമസിസ്റ്റിനെയോ ബന്ധപ്പെടുക. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.clinical": {
    text: "വൈദ്യോപദേശം നൽകാൻ എനിക്ക് കഴിയില്ല. ദയവായി ഡോക്ടറോടോ ഫാർമസിസ്റ്റിനോടോ ചോദിക്കുക. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.outOfScope": {
    text: "ഇത് ശബ്ദത്തിലൂടെ ഇപ്പോൾ ചെയ്യാൻ കഴിയില്ല, ഒന്നും മാറ്റിയിട്ടില്ല. ഡോസ് രേഖപ്പെടുത്തുകയോ നീട്ടിവെക്കുകയോ ചെയ്യാൻ, ഇന്നത്തെ ഡോസുകളിലെ ബട്ടണുകൾ ഉപയോഗിക്കുക.",
    reviewed: true,
  },
  "ayu.answer.rephrase": {
    text: 'ക്ഷമിക്കണം, അത് മനസ്സിലായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. ഇങ്ങനെ ചോദിക്കാം: "{first}", "{second}" അല്ലെങ്കിൽ "{third}"',
    reviewed: true,
  },
  "ayu.answer.notKept": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല. സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളും അവയുടെ ഉദ്ധരിച്ച വാക്കുകളും മാത്രമേ സൂക്ഷിച്ചിട്ടുള്ളൂ.",
    reviewed: true,
  },
  "ayu.answer.notConfirmed": {
    text: "ഇതൊരു ഓർമ്മപ്പെടുത്തലാണ്. ബുക്കിംഗ് സ്ഥിരീകരിച്ചിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.todayNone": {
    text: "ഇന്ന് {name}-ന് സ്ഥിരീകരിച്ച പരിചരണ പദ്ധതിയിൽ ഡോസുകളൊന്നും ഷെഡ്യൂൾ ചെയ്തിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.todayOne": { text: "ഇന്ന് {name}-ന് ഒരു ഡോസ് ഷെഡ്യൂൾ ചെയ്തിട്ടുണ്ട്.", reviewed: true },
  "ayu.answer.todayMany": {
    one: "ഇന്ന് {name}-ന് {count} ഡോസ് ഷെഡ്യൂൾ ചെയ്തിട്ടുണ്ട്.",
    other: "ഇന്ന് {name}-ന് {count} ഡോസുകൾ ഷെഡ്യൂൾ ചെയ്തിട്ടുണ്ട്.",
    reviewed: true,
  },
  "ayu.answer.todayHint": { text: "പട്ടിക സ്ക്രീനിലുണ്ട്.", reviewed: true },
  "ayu.answer.state.upcoming": { text: "വരാനിരിക്കുന്നു", reviewed: true },
  "ayu.answer.state.due": { text: "ഇപ്പോൾ സമയമായി", reviewed: true },
  "ayu.answer.state.snoozed": { text: "നീട്ടിവെച്ചു", reviewed: true },
  "ayu.answer.state.not_reported": {
    text: "റിപ്പോർട്ട് ചെയ്തിട്ടില്ല",
    reviewed: true,
  },
  "ayu.answer.state.taken": { text: "കഴിച്ചതായി രേഖപ്പെടുത്തി", reviewed: true },
  "ayu.answer.state.skipped": {
    text: "ഒഴിവാക്കിയതായി രേഖപ്പെടുത്തി",
    reviewed: true,
  },
  "ayu.answer.snoozedUntil": { text: "{time} വരെ നീട്ടിവെച്ചു", reviewed: true },
  "ayu.answer.at": { text: "{time}-ന്", reviewed: true },
  "ayu.answer.reminder": { text: "ഓർമ്മപ്പെടുത്തൽ {time}", reviewed: true },
  "ayu.answer.followNone": {
    text: "{name}-ന് വരാനിരിക്കുന്ന ഫോളോ-അപ്പൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.next": {
    text: "{name}-ന്റെ അടുത്ത ഫോളോ-അപ്പ്: {date}.",
    reviewed: true,
  },
  "ayu.answer.time": { text: "സമയം {time}.", reviewed: true },
  "ayu.answer.noTime": { text: "സമയം നൽകിയിട്ടില്ല.", reviewed: true },
  "ayu.answer.place": { text: "സ്ഥലം: {place}.", reviewed: true },
  "ayu.answer.noPlace": { text: "സ്ഥലം നൽകിയിട്ടില്ല.", reviewed: true },
  "ayu.answer.doctorWords": {
    text: "ഡോക്ടറുടെ വാക്കുകൾ: {quotes}",
    reviewed: true,
  },
  "ayu.answer.noQuote": {
    text: "ഉദ്ധരിച്ച വാക്കുകൾ സൂക്ഷിച്ചിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.fromOn": { text: "{date}-ലെ കൺസൾട്ടേഷനിൽ നിന്ന്.", reviewed: true },
  "ayu.answer.gone": {
    text: "ഈ ഉപകരണത്തിൽ ഇനി ഇല്ലാത്ത ഒരു കൺസൾട്ടേഷനിൽ നിന്ന്.",
    reviewed: true,
  },
  "ayu.answer.appliedSrc": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ലാത്ത ഒരു കൺസൾട്ടേഷനിൽ നിന്ന് ({date}-ന് നിർദ്ദേശങ്ങൾ പ്രയോഗിച്ചു).",
    reviewed: true,
  },
  "ayu.answer.cNone": {
    text: "{name}-ന് കൺസൾട്ടേഷനൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.cApplied": {
    text: "{name}-നായി {date}-ന് നിർദ്ദേശങ്ങൾ പ്രയോഗിച്ച ഒരു കൺസൾട്ടേഷൻ.",
    reviewed: true,
  },
  "ayu.answer.cOn": { text: "{name}-നുള്ള {label}-ലെ കൺസൾട്ടേഷൻ.", reviewed: true },
  "ayu.answer.unreadable": {
    text: "ഈ ഉപകരണത്തിൽ ട്രാൻസ്ക്രിപ്റ്റ് വായിക്കാനായില്ല.",
    reviewed: true,
  },
  "ayu.answer.verifiedN": {
    text: "സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ: {count}.",
    reviewed: true,
  },
  "ayu.answer.noVerified": {
    text: "ഈ കൺസൾട്ടേഷനിൽ നിന്ന് സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളൊന്നും സൂക്ഷിച്ചിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.heard": {
    one: "ട്രാൻസ്‌ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിച്ചിട്ടില്ല: ഡോക്ടറുടേതായി ലേബൽ ചെയ്ത {count} വരി.",
    other:
      "ട്രാൻസ്‌ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിച്ചിട്ടില്ല: ഡോക്ടറുടേതായി ലേബൽ ചെയ്ത {count} വരികൾ.",
    reviewed: true,
  },
  "ayu.answer.noDoctor": {
    text: "ഡോക്ടറുടേതായി ലേബൽ ചെയ്ത ട്രാൻസ്ക്രിപ്റ്റ് വരികളൊന്നുമില്ല.",
    reviewed: true,
  },
  "ayu.answer.heardHead": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിച്ചിട്ടില്ല:",
    reviewed: true,
  },
  "ayu.answer.quoted": { text: "ഉദ്ധരണി:", reviewed: true },
  "ayu.answer.details": { text: "വിശദാംശങ്ങൾ സ്ക്രീനിലുണ്ട്.", reviewed: true },
  "ayu.answer.medicine": { text: "മരുന്ന്:", reviewed: true },
  "ayu.answer.followUp": { text: "ഫോളോ-അപ്പ്:", reviewed: true },
  "ayu.answer.measurement": { text: "അളവ്:", reviewed: true },
  "ayu.answer.noUnit": { text: "യൂണിറ്റോ ലക്ഷ്യമോ നൽകിയിട്ടില്ല.", reviewed: true },
  "ayu.answer.confirmedBooking": {
    text: "ബുക്കിംഗ് സ്ഥിരീകരിച്ചതായി രേഖ കാണിക്കുന്നു.",
    reviewed: true,
  },
  "ayu.answer.chooseLead": {
    text: "{name}-ന് {count} കൺസൾട്ടേഷനുകളുണ്ട്.",
    reviewed: true,
  },
  "ayu.answer.retry": {
    text: "ഇത് ഒരു കൺസൾട്ടേഷനുമായി പൊരുത്തപ്പെട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.which": { text: "ഏതാണ്?", reviewed: true },
  "ayu.answer.mostRecent": { text: "ഏറ്റവും പുതിയത്", reviewed: true },
  "ayu.answer.tap": {
    text: "ഒന്ന് തിരഞ്ഞെടുക്കുക, അല്ലെങ്കിൽ അതിന്റെ നമ്പറോ തീയതിയോ പറയുക.",
    reviewed: true,
  },
  "ayu.answer.storedLabel": {
    text: "{date} (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല)",
    reviewed: true,
  },
  "ayu.answer.appliedLabel": {
    text: "{date}-ന് പ്രയോഗിച്ച നിർദ്ദേശങ്ങൾ (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല)",
    reviewed: true,
  },
  "ayu.answer.askGone": {
    text: "ആ കൺസൾട്ടേഷൻ ഇപ്പോൾ ഈ ഉപകരണത്തിലില്ല. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: true,
  },
  "ayu.answer.askFailed": {
    text: "Ayu-വിന് ഇത് ഇപ്പോൾ പരിശോധിക്കാനായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. വീണ്ടും ശ്രമിക്കുക.",
    reviewed: true,
  },
  "ayu.answer.askTooLong": {
    text: "കുറച്ചുകൂടി ചെറിയ ചോദ്യം ചോദിക്കുക ({max} അക്ഷരം വരെ).",
    reviewed: true,
  },
  "ayu.answer.askReadFailed": {
    text: "ഈ ഉപകരണത്തിൽ നിങ്ങളുടെ പരിചരണ പദ്ധതി വായിക്കാനായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: true,
  },
};
