import type { FeatureCatalog } from "../../types";
import type { K } from "../en/bills";

export const ml: FeatureCatalog<K>["ml"] = {
  "bills.title": { text: "ബിൽ വിവരങ്ങൾ", reviewed: false },
  "bills.suggested": { text: "ഫോട്ടോയിലെ വാചകത്തിൽ നിന്നുള്ള നിർദ്ദേശം. സ്ഥിരീകരിക്കുന്നതിന് മുമ്പ് ഓരോ വിവരവും പരിശോധിക്കുക.", reviewed: false },
  "bills.amount": { text: "തുക (₹)", reviewed: false },
  "bills.date": { text: "ബിൽ തീയതി", reviewed: false },
  "bills.facility": { text: "ആശുപത്രി, ക്ലിനിക് അല്ലെങ്കിൽ ഫാർമസി", reviewed: false },
  "bills.payer": { text: "ആരാണ് പണം നൽകിയത്?", reviewed: false },
  "bills.self": { text: "സ്വയം", reviewed: false },
  "bills.insurance": { text: "ഇൻഷുറൻസ്", reviewed: false },
  "bills.scheme": { text: "പദ്ധതി", reviewed: false },
  "bills.confirm": { text: "ബിൽ സ്ഥിരീകരിക്കുക", reviewed: false },
  "bills.confirmed": { text: "ബിൽ സ്ഥിരീകരിച്ചു.", reviewed: false },
  "bills.error": { text: "ബിൽ സൂക്ഷിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "bills.loadError": { text: "ബില്ലുകൾ വായിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: false },
  "bills.totals": { text: "വാർഷിക ബിൽ ആകെ തുക", reviewed: false },
  "bills.empty": { text: "സ്ഥിരീകരിച്ച ബില്ലുകൾ ഇതുവരെ ഇല്ല.", reviewed: false },
  "bills.total": { text: "ആകെ", reviewed: false },
  "bills.exportLabel": { text: "സ്ഥിരീകരിച്ച ബില്ലുകൾ", reviewed: false },
};
