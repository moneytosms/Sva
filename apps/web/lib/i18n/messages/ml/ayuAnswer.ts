import type { FeatureCatalog } from "../../types";
import type { K } from "../en/ayuAnswer";

export const ml: FeatureCatalog<K>["ml"] = {
  "ayu.answer.doseChange": {
    text: "നിങ്ങളുടെ സ്ഥിരീകരിച്ച മരുന്ന് പദ്ധതി എനിക്ക് വായിക്കാം, പക്ഷേ ഡോസ് മാറ്റാനോ മരുന്ന് നിർത്താനോ കഴിയില്ല. മാറ്റത്തിന് ഡോക്ടറും സാധുവായ കുറിപ്പടിയും വേണം. ദയവായി ഡോക്ടറെയോ ഫാർമസിസ്റ്റിനെയോ ബന്ധപ്പെടുക. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.clinical": {
    text: "വൈദ്യോപദേശം നൽകാൻ എനിക്ക് കഴിയില്ല. ദയവായി ഡോക്ടറോടോ ഫാർമസിസ്റ്റിനോടോ ചോദിക്കുക. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.outOfScope": {
    text: "ഇത് ശബ്ദത്തിലൂടെ ഇപ്പോൾ ചെയ്യാൻ കഴിയില്ല, ഒന്നും മാറ്റിയിട്ടില്ല. ഡോസ് രേഖപ്പെടുത്തുകയോ നീട്ടിവെക്കുകയോ ചെയ്യാൻ, ഇന്നത്തെ ഡോസുകളിലെ ബട്ടണുകൾ ഉപയോഗിക്കുക.",
    reviewed: false,
  },
  "ayu.answer.rephrase": {
    text: 'ക്ഷമിക്കണം, അത് മനസ്സിലായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. ഇങ്ങനെ ചോദിക്കാം: "{first}", "{second}" അല്ലെങ്കിൽ "{third}"',
    reviewed: false,
  },
  "ayu.answer.notKept": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല. സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളും അവയുടെ ഉദ്ധരിച്ച വാക്കുകളും മാത്രമേ സേവ് ചെയ്തിട്ടുള്ളൂ.",
    reviewed: false,
  },
  "ayu.answer.notConfirmed": {
    text: "ഇതൊരു ഓർമ്മപ്പെടുത്തലാണ്. ബുക്കിംഗ് സ്ഥിരീകരിച്ചിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.todayNone": {
    text: "ഇന്ന് {name}ക്ക് സ്ഥിരീകരിച്ച മരുന്ന് പദ്ധതിയിൽ ഡോസുകളൊന്നും ഷെഡ്യൂൾ ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.todayOne": { text: "ഇന്ന് {name}ക്ക് ഒരു ഡോസ്.", reviewed: false },
  "ayu.answer.todayMany": {
    one: "ഇന്ന് {name}ക്ക് {count} ഡോസുകൾ.",
    other: "ഇന്ന് {name}ക്ക് {count} ഡോസുകൾ.",
    reviewed: false,
  },
  "ayu.answer.todayHint": { text: "പട്ടിക സ്ക്രീനിലുണ്ട്.", reviewed: false },
  "ayu.answer.state.upcoming": { text: "വരാനിരിക്കുന്നു", reviewed: false },
  "ayu.answer.state.due": { text: "ഇപ്പോൾ സമയമായി", reviewed: false },
  "ayu.answer.state.snoozed": { text: "നീട്ടിവെച്ചു", reviewed: false },
  "ayu.answer.state.not_reported": {
    text: "റിപ്പോർട്ട് ചെയ്തിട്ടില്ല",
    reviewed: false,
  },
  "ayu.answer.state.taken": { text: "കഴിച്ചതായി രേഖപ്പെടുത്തി", reviewed: false },
  "ayu.answer.state.skipped": {
    text: "ഒഴിവാക്കിയതായി രേഖപ്പെടുത്തി",
    reviewed: false,
  },
  "ayu.answer.snoozedUntil": { text: "{time} വരെ നീട്ടിവെച്ചു", reviewed: false },
  "ayu.answer.at": { text: "{time}ന്", reviewed: false },
  "ayu.answer.reminder": { text: "ഓർമ്മപ്പെടുത്തൽ {time}", reviewed: false },
  "ayu.answer.followNone": {
    text: "{name}ക്ക് വരാനിരിക്കുന്ന ഫോളോ-അപ്പൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.next": {
    text: "{name}ന്റെ അടുത്ത ഫോളോ-അപ്പ്: {date}.",
    reviewed: false,
  },
  "ayu.answer.time": { text: "സമയം {time}.", reviewed: false },
  "ayu.answer.noTime": { text: "സമയം നൽകിയിട്ടില്ല.", reviewed: false },
  "ayu.answer.place": { text: "സ്ഥലം: {place}.", reviewed: false },
  "ayu.answer.noPlace": { text: "സ്ഥലം നൽകിയിട്ടില്ല.", reviewed: false },
  "ayu.answer.doctorWords": {
    text: "ഡോക്ടറുടെ വാക്കുകൾ: {quotes}",
    reviewed: false,
  },
  "ayu.answer.noQuote": {
    text: "ഉദ്ധരിച്ച വാക്കുകൾ സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.fromOn": { text: "{date}ലെ കൺസൾട്ടേഷനിൽ നിന്ന്.", reviewed: false },
  "ayu.answer.gone": {
    text: "ഈ ഉപകരണത്തിൽ ഇനി ഇല്ലാത്ത ഒരു കൺസൾട്ടേഷനിൽ നിന്ന്.",
    reviewed: false,
  },
  "ayu.answer.appliedSrc": {
    text: "ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ലാത്ത ഒരു കൺസൾട്ടേഷനിൽ നിന്ന് ({date}ന് നിർദ്ദേശങ്ങൾ പ്രയോഗിച്ചു).",
    reviewed: false,
  },
  "ayu.answer.cNone": {
    text: "{name}ക്ക് കൺസൾട്ടേഷനൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.cApplied": {
    text: "{date}ന് നിർദ്ദേശങ്ങൾ പ്രയോഗിച്ച ഒരു കൺസൾട്ടേഷൻ, {name}ക്ക്.",
    reviewed: false,
  },
  "ayu.answer.cOn": { text: "{label}ലെ കൺസൾട്ടേഷൻ, {name}ക്ക്.", reviewed: false },
  "ayu.answer.unreadable": {
    text: "ഈ ഉപകരണത്തിൽ ട്രാൻസ്ക്രിപ്റ്റ് വായിക്കാനായില്ല.",
    reviewed: false,
  },
  "ayu.answer.verifiedN": {
    text: "സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങൾ: {count}.",
    reviewed: false,
  },
  "ayu.answer.noVerified": {
    text: "ഈ കൺസൾട്ടേഷനിൽ നിന്ന് സ്ഥിരീകരിച്ച നിർദ്ദേശങ്ങളൊന്നും സേവ് ചെയ്തിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.heard": {
    one: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിച്ചിട്ടില്ല: ഡോക്ടറുടേതായി ലേബൽ ചെയ്ത {count} വരികൾ.",
    other:
      "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിച്ചിട്ടില്ല: ഡോക്ടറുടേതായി ലേബൽ ചെയ്ത {count} വരികൾ.",
    reviewed: false,
  },
  "ayu.answer.noDoctor": {
    text: "ഡോക്ടറുടേതായി ലേബൽ ചെയ്ത ട്രാൻസ്ക്രിപ്റ്റ് വരികളൊന്നുമില്ല.",
    reviewed: false,
  },
  "ayu.answer.heardHead": {
    text: "ട്രാൻസ്ക്രിപ്റ്റിൽ നിന്ന്, സ്ഥിരീകരിച്ചിട്ടില്ല:",
    reviewed: false,
  },
  "ayu.answer.quoted": { text: "ഉദ്ധരണി:", reviewed: false },
  "ayu.answer.details": { text: "വിശദാംശങ്ങൾ സ്ക്രീനിലുണ്ട്.", reviewed: false },
  "ayu.answer.medicine": { text: "മരുന്ന്:", reviewed: false },
  "ayu.answer.followUp": { text: "ഫോളോ-അപ്പ്:", reviewed: false },
  "ayu.answer.measurement": { text: "അളവ്:", reviewed: false },
  "ayu.answer.noUnit": { text: "യൂണിറ്റോ ലക്ഷ്യമോ നൽകിയിട്ടില്ല.", reviewed: false },
  "ayu.answer.confirmedBooking": {
    text: "ബുക്കിംഗ് സ്ഥിരീകരിച്ചതായി രേഖ കാണിക്കുന്നു.",
    reviewed: false,
  },
  "ayu.answer.chooseLead": {
    text: "{name}ക്ക് {count} കൺസൾട്ടേഷനുകളുണ്ട്.",
    reviewed: false,
  },
  "ayu.answer.retry": {
    text: "ഇത് ഒരു കൺസൾട്ടേഷനുമായി പൊരുത്തപ്പെട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.which": { text: "ഏതാണ്?", reviewed: false },
  "ayu.answer.mostRecent": { text: "ഏറ്റവും പുതിയത്", reviewed: false },
  "ayu.answer.tap": {
    text: "ഒന്ന് തിരഞ്ഞെടുക്കുക, അല്ലെങ്കിൽ അതിന്റെ നമ്പറോ തീയതിയോ പറയുക.",
    reviewed: false,
  },
  "ayu.answer.storedLabel": {
    text: "{date} (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല)",
    reviewed: false,
  },
  "ayu.answer.appliedLabel": {
    text: "{date}ന് നിർദ്ദേശങ്ങൾ പ്രയോഗിച്ചു (ട്രാൻസ്ക്രിപ്റ്റ് സൂക്ഷിച്ചിട്ടില്ല)",
    reviewed: false,
  },
  "ayu.answer.askGone": {
    text: "ഈ ഉപകരണത്തിൽ ഇനി ഇല്ലാത്ത ആ കൺസൾട്ടേഷൻ. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: false,
  },
  "ayu.answer.askFailed": {
    text: "ഇത് ഇപ്പോൾ പരിശോധിക്കാനായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല. വീണ്ടും ശ്രമിക്കുക.",
    reviewed: false,
  },
  "ayu.answer.askTooLong": {
    text: "കുറച്ചുകൂടി ചെറിയ ചോദ്യം ചോദിക്കുക ({max} അക്ഷരം വരെ).",
    reviewed: false,
  },
  "ayu.answer.askReadFailed": {
    text: "ഈ ഉപകരണത്തിൽ നിങ്ങളുടെ ചികിത്സാ പദ്ധതി വായിക്കാനായില്ല. ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: false,
  },
};
