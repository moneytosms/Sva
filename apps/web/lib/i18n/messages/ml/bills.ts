import type { FeatureCatalog } from "../../types";
import type { K } from "../en/bills";

export const ml: FeatureCatalog<K>["ml"] = {
  "bills.title": { text: "ബിൽ വിവരങ്ങൾ", reviewed: true },
  "bills.suggested": { text: "ഫോട്ടോയിലെ വാചകത്തിൽ നിന്നുള്ള നിർദ്ദേശം. സ്ഥിരീകരിക്കുന്നതിന് മുമ്പ് ഓരോ വിവരവും പരിശോധിക്കുക.", reviewed: true },
  "bills.amount": { text: "തുക (₹)", reviewed: true },
  "bills.date": { text: "ബിൽ തീയതി", reviewed: true },
  "bills.facility": { text: "ആശുപത്രി, ക്ലിനിക് അല്ലെങ്കിൽ ഫാർമസി", reviewed: true },
  "bills.payer": { text: "ആരാണ് പണം നൽകിയത്?", reviewed: true },
  "bills.self": { text: "സ്വയം", reviewed: true },
  "bills.insurance": { text: "ഇൻഷുറൻസ്", reviewed: true },
  "bills.scheme": { text: "പദ്ധതി", reviewed: true },
  "bills.confirm": { text: "ബിൽ സ്ഥിരീകരിക്കുക", reviewed: true },
  "bills.confirmed": { text: "ബിൽ സ്ഥിരീകരിച്ചു.", reviewed: true },
  "bills.error": { text: "ബിൽ സൂക്ഷിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
  "bills.loadError": { text: "ബില്ലുകൾ വായിക്കാനായില്ല. വീണ്ടും ശ്രമിക്കുക.", reviewed: true },
  "bills.totals": { text: "വാർഷിക ബിൽ ആകെ തുക", reviewed: true },
  "bills.empty": { text: "സ്ഥിരീകരിച്ച ബില്ലുകൾ ഇതുവരെ ഇല്ല.", reviewed: true },
  "bills.total": { text: "ആകെ", reviewed: true },
  "bills.exportLabel": { text: "സ്ഥിരീകരിച്ച ബില്ലുകൾ", reviewed: true },
};
