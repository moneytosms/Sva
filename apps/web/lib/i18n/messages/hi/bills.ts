import type { FeatureCatalog } from "../../types";
import type { K } from "../en/bills";

export const hi: FeatureCatalog<K>["hi"] = {
  "bills.title": { text: "बिल का विवरण", reviewed: false },
  "bills.suggested": { text: "फ़ोटो के पाठ से सुझाया गया। पुष्टि से पहले हर जानकारी जांचें।", reviewed: false },
  "bills.amount": { text: "राशि (₹)", reviewed: false },
  "bills.date": { text: "बिल की तारीख", reviewed: false },
  "bills.facility": { text: "अस्पताल, क्लिनिक या फ़ार्मेसी", reviewed: false },
  "bills.payer": { text: "किसने भुगतान किया?", reviewed: false },
  "bills.self": { text: "खुद", reviewed: false },
  "bills.insurance": { text: "बीमा", reviewed: false },
  "bills.scheme": { text: "योजना", reviewed: false },
  "bills.confirm": { text: "बिल की पुष्टि करें", reviewed: false },
  "bills.confirmed": { text: "बिल की पुष्टि हुई।", reviewed: false },
  "bills.error": { text: "बिल सहेजा नहीं गया। फिर कोशिश करें।", reviewed: false },
  "bills.loadError": { text: "बिल पढ़े नहीं जा सके। फिर कोशिश करें।", reviewed: false },
  "bills.totals": { text: "सालाना बिल का योग", reviewed: false },
  "bills.empty": { text: "अभी कोई पुष्ट बिल नहीं है।", reviewed: false },
  "bills.total": { text: "कुल", reviewed: false },
  "bills.exportLabel": { text: "पुष्ट बिल", reviewed: false },
};
