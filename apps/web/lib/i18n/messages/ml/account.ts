import type { FeatureCatalog } from "../../types";
import type { K } from "../en/account";

export const ml: FeatureCatalog<K>["ml"] = {
  "account.heading": { text: "അക്കൗണ്ട്", reviewed: false },
  "account.loading": { text: "അക്കൗണ്ട് പരിശോധിക്കുന്നു", reviewed: false },
  "account.signIn.emailLabel": { text: "ഇമെയിൽ വിലാസം", reviewed: false },
  "account.signIn.sendCode": { text: "കോഡ് അയയ്ക്കുക", reviewed: false },
  "account.signIn.codeSent": {
    text: "{email} എന്ന വിലാസത്തിലേക്ക് 6 അക്ക കോഡ് അയച്ചിട്ടുണ്ട്. ഇത് താഴെ നൽകുക. കോഡിന്റെ കാലാവധി 10 മിനിറ്റാണ്.",
    reviewed: false,
  },
  "account.signIn.codeLabel": { text: "6 അക്ക കോഡ്", reviewed: false },
  "account.signIn.verify": { text: "സൈൻ ഇൻ ചെയ്യുക", reviewed: false },
  "account.signIn.verifying": { text: "കോഡ് പരിശോധിക്കുന്നു", reviewed: false },
  "account.signIn.changeEmail": { text: "ഇമെയിൽ മാറ്റുക", reviewed: false },
  "account.signIn.processing": {
    text: "അക്കൗണ്ട് സൈൻ ഇൻ Sva സെർവറിലാണ് നടക്കുന്നത്. നിങ്ങളുടെ ആരോഗ്യ രേഖകൾ ഈ ഉപകരണത്തിൽ തന്നെ തുടരും.",
    reviewed: false,
  },
  "account.signedIn.asEmail": {
    text: "സൈൻ ഇൻ ചെയ്തത്: {email}",
    reviewed: false,
  },
  "account.signedIn.admin": { text: "അഡ്മിൻ", reviewed: false },
  "account.signedIn.adminConsole": { text: "അഡ്മിൻ കൺസോൾ തുറക്കുക", reviewed: false },
  "account.signedIn.signOut": { text: "സൈൻ ഔട്ട് ചെയ്യുക", reviewed: false },
  "account.signedIn.signingOut": { text: "സൈൻ ഔട്ട് ചെയ്യുന്നു", reviewed: false },
  "account.delete.start": {
    text: "എന്റെ സെർവർ അക്കൗണ്ട് ഇല്ലാതാക്കുക",
    reviewed: false,
  },
  "account.delete.copy": {
    text: "Sva സെർവറിൽ നിന്ന് നിങ്ങളുടെ അക്കൗണ്ട്, കെയർഗിവർ ലിങ്കുകൾ, പങ്കിട്ട സംഗ്രഹങ്ങൾ, പുഷ്/Telegram ലിങ്കുകൾ, ഡോണർ പ്രൊഫൈൽ എന്നിവ ഇല്ലാതാകും. ഈ ഉപകരണത്തിലെ ആരോഗ്യ രേഖകൾക്ക് മാറ്റമൊന്നുമില്ല. ഇത് പഴയപടിയാക്കാനാവില്ല.",
    reviewed: false,
  },
  "account.delete.confirm": {
    text: "അതെ, എന്റെ സെർവർ അക്കൗണ്ട് ഇല്ലാതാക്കുക",
    reviewed: false,
  },
  "account.delete.deleting": {
    text: "സെർവർ അക്കൗണ്ട് ഇല്ലാതാക്കുന്നു",
    reviewed: false,
  },
  "account.delete.cancel": { text: "റദ്ദാക്കുക", reviewed: false },
  "account.delete.done": {
    text: "നിങ്ങളുടെ സെർവർ അക്കൗണ്ട് ഇല്ലാതാക്കി. ഈ ഉപകരണത്തിലെ ആരോഗ്യ രേഖകൾ ഇപ്പോഴും ഉണ്ട്.",
    reviewed: false,
  },
  "account.error.invalidEmail": {
    text: "സാധുവായ ഇമെയിൽ വിലാസം നൽകുക.",
    reviewed: false,
  },
  "account.error.invalidCode": {
    text: "കോഡ് ചേരുന്നില്ല. ഏറ്റവും പുതിയ ഇമെയിൽ പരിശോധിച്ച് വീണ്ടും ശ്രമിക്കുക.",
    reviewed: false,
  },
  "account.error.codeExpired": {
    text: "ഈ കോഡ് ഇനി ഉപയോഗിക്കാനാവില്ല. പുതിയ കോഡ് അയയ്ക്കുക.",
    reviewed: false,
  },
  "account.error.rateLimited": {
    text: "ശ്രമങ്ങൾ കൂടുതലായി. കുറച്ച് മിനിറ്റ് കാത്തിരുന്ന് വീണ്ടും ശ്രമിക്കുക.",
    reviewed: false,
  },
  "account.error.network": {
    text: "Sva സെർവറുമായി ബന്ധപ്പെടാനായില്ല. ഈ ഉപകരണത്തിൽ Sva തുടർന്നും ഉപയോഗിക്കാം, പിന്നീട് വീണ്ടും ശ്രമിക്കുക.",
    reviewed: false,
  },
  "account.error.generic": {
    text: "Sva സെർവറിൽ എന്തോ പിഴവ് സംഭവിച്ചു. ഈ ഉപകരണത്തിൽ ഒന്നും മാറ്റിയിട്ടില്ല.",
    reviewed: false,
  },
  "account.onboardingLink": {
    text: "കുടുംബത്തെ ബന്ധിപ്പിക്കാൻ സൈൻ ഇൻ ചെയ്യുക (ഐച്ഛികം)",
    reviewed: false,
  },
  "account.settings.title": { text: "ക്രമീകരണങ്ങൾ", reviewed: false },
  "account.signIn.step1": { text: "ഘട്ടം 1/2: നിങ്ങളുടെ ഇമെയിൽ", reviewed: false },
  "account.signIn.step2": { text: "ഘട്ടം 2/2: 6 അക്ക കോഡ്", reviewed: false },
  "account.signIn.subtitle": {
    text: "കുടുംബ കെയർഗിവർമാരെയോ ആശ്രിതരെയോ ബ്ലഡ് ഡോണർ സർക്കിളിനെയോ ബന്ധിപ്പിക്കാൻ സൈൻ ഇൻ ചെയ്യുക.",
    reviewed: false,
  },
  "account.gate.heading": { text: "ഈ പേജ് തുറക്കാൻ സൈൻ ഇൻ ചെയ്യുക", reviewed: false },
  "account.gate.copy": {
    text: "കുടുംബ പങ്കിടൽ, ആശ്രിതർ, ബ്ലഡ് ഡോണർ സർക്കിൾ എന്നിവയ്ക്ക് അക്കൗണ്ട് ആവശ്യമാണ്. നിങ്ങളുടെ ആരോഗ്യ രേഖകൾ ഈ ഉപകരണത്തിൽ തന്നെ തുടരും.",
    reviewed: false,
  },
  "account.gate.signIn": { text: "സൈൻ ഇൻ", reviewed: false },
};
