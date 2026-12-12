import type { FeatureCatalog } from "../../types";
import type { K } from "../en/bills";

export const hi: FeatureCatalog<K>["hi"] = {
  "bills.title": { text: "बिल का विवरण", reviewed: true },
  "bills.suggested": { text: "फ़ोटो के पाठ से सुझाया गया। पुष्टि से पहले हर जानकारी जांचें।", reviewed: true },
  "bills.amount": { text: "राशि (₹)", reviewed: true },
  "bills.date": { text: "बिल की तारीख", reviewed: true },
  "bills.facility": { text: "अस्पताल, क्लिनिक या फ़ार्मेसी", reviewed: true },
  "bills.payer": { text: "किसने भुगतान किया?", reviewed: true },
  "bills.self": { text: "खुद", reviewed: true },
  "bills.insurance": { text: "बीमा", reviewed: true },
  "bills.scheme": { text: "योजना", reviewed: true },
  "bills.confirm": { text: "बिल की पुष्टि करें", reviewed: true },
  "bills.confirmed": { text: "बिल की पुष्टि हुई।", reviewed: true },
  "bills.error": { text: "बिल सहेजा नहीं गया। फिर कोशिश करें।", reviewed: true },
  "bills.loadError": { text: "बिल पढ़े नहीं जा सके। फिर कोशिश करें।", reviewed: true },
  "bills.totals": { text: "सालाना बिल का योग", reviewed: true },
  "bills.empty": { text: "अभी कोई पुष्ट बिल नहीं है।", reviewed: true },
  "bills.total": { text: "कुल", reviewed: true },
  "bills.exportLabel": { text: "पुष्ट बिल", reviewed: true },
};
