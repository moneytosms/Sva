import type { FeatureCatalog } from "../../types";
import type { K } from "../en/cloudSpeech";

export const ml: FeatureCatalog<K>["ml"] = {
  "cloudSpeech.title": { text: "ക്ലൗഡ് സംസാരം ({provider})", reviewed: false },
  "cloudSpeech.provider.sarvam": { text: "Sarvam AI", reviewed: false },
  "cloudSpeech.provider.azure": { text: "Microsoft Azure Speech", reviewed: false },
  "cloudSpeech.place": { text: "പ്രോസസ്സിംഗ് സ്ഥലം: {provider}, Sva സെർവറിന് പുറത്ത്. Sva സെർവർ നിങ്ങളുടെ അഭ്യർത്ഥന കൈമാറുക മാത്രം ചെയ്യുന്നു, സൂക്ഷിക്കുന്നില്ല.", reviewed: false },
  "cloudSpeech.record.title": { text: "ട്രാൻസ്ക്രിപ്ഷനായി {provider} ഉപയോഗിക്കുക", reviewed: false },
  "cloudSpeech.record.body": { text: "നിങ്ങൾ റെക്കോർഡ് ചെയ്ത ഓഡിയോ ട്രാൻസ്ക്രിപ്ഷനായി {provider}-ലേക്ക് അയയ്ക്കുന്നു. മലയാളവും ഹിന്ദിയും നന്നായി തിരിച്ചറിയും. ആദ്യം ഓഫ് ആയിരിക്കും, റീലോഡ് ചെയ്യുമ്പോൾ വീണ്ടും ഓഫ് ആകും. {provider} പരാജയപ്പെട്ടാൽ ലോക്കൽ സംസാരം ഉപയോഗിക്കും, ട്രാൻസ്ക്രിപ്റ്റിൽ അത് കാണിക്കും.", reviewed: false },
  "cloudSpeech.play.title": { text: "{provider} ഉപയോഗിച്ച് സ്വാഭാവിക ശബ്ദം", reviewed: false },
  "cloudSpeech.play.body": { text: "ആയു പറയുന്ന വാചകം ശബ്ദമാക്കാൻ {provider}-ലേക്ക് അയയ്ക്കുന്നു. ഇന്റർനെറ്റ് വേണം. ആദ്യം ഓഫ് ആയിരിക്കും, റീലോഡ് ചെയ്യുമ്പോൾ വീണ്ടും ഓഫ് ആകും. {provider} പരാജയപ്പെട്ടാൽ ലോക്കൽ സംസാരം ഉപയോഗിക്കും, ശബ്ദ ലേബലിൽ അത് കാണിക്കും.", reviewed: false },
  "cloudSpeech.key.label": { text: "നിങ്ങളുടെ Sarvam API കീ (ഓപ്ഷണൽ)", reviewed: false },
  "cloudSpeech.key.clear": { text: "മായ്ക്കുക", reviewed: false },
  "cloudSpeech.key.note": { text: "ഈ ടാബിന്റെ മെമ്മറിയിൽ മാത്രം സൂക്ഷിക്കുന്നു. ഓരോ ക്ലൗഡ് അഭ്യർത്ഥനയോടും Sva സെർവറിലേക്ക് അയയ്ക്കുന്നു, അത് Sarvam-ന് കൈമാറുകയും ഒരിക്കലും സൂക്ഷിക്കുകയും ചെയ്യുന്നില്ല. ഇല്ലെങ്കിൽ സെർവറിന്റെ കീ ഉണ്ടെങ്കിൽ അത് ഉപയോഗിക്കും.", reviewed: false },
  "cloudSpeech.key.error": { text: "ലൈൻ ബ്രേക്ക് ഇല്ലാതെ {max} സാധാരണ ASCII അക്ഷരങ്ങൾ വരെ ഉപയോഗിക്കുക.", reviewed: false },
};
