import type { FeatureCatalog } from "../../types";
import type { K } from "../en/checklists";

export const ml: FeatureCatalog<K>["ml"] = {
  "checklists.title": { text: 'ആശുപത്രി, ക്ലെയിം പട്ടികകൾ', reviewed: true },
  "checklists.choose": { text: 'പട്ടിക തിരഞ്ഞെടുക്കുക', reviewed: true },
  "checklists.verified": { text: 'അവസാനം പരിശോധിച്ചത്: {date} · പതിപ്പ് {version}', reviewed: true },
  "checklists.ready": { text: 'ഈ സന്ദർശനത്തിന് തയ്യാറാണ്', reviewed: true },
  "checklists.wallet": { text: 'വാലറ്റിൽ ({count})', reviewed: true },
  "checklists.add": { text: 'വാലറ്റിൽ ചേർക്കുക', reviewed: true },
  "checklists.sources": { text: 'ഉറവിടങ്ങൾ', reviewed: true },
  "checklists.loading": { text: 'വാലറ്റ് പരിശോധിക്കുന്നു', reviewed: true },
  "checklists.error": { text: 'വാലറ്റ് വായിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.', reviewed: true },
  "checklists.retry": { text: 'വീണ്ടും ശ്രമിക്കുക', reviewed: true },
};
