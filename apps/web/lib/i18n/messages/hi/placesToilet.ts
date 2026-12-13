import type { FeatureCatalog } from "../../types";
import type { K } from "../en/placesToilet";

export const hi: FeatureCatalog<K>["hi"] = {
  "placesToilet.title": { text: "सार्वजनिक शौचालय", reviewed: false },
  "placesToilet.entrance": { text: "बिना सीढ़ियों का प्रवेश", reviewed: false },
  "placesToilet.parking": { text: "सुलभ पार्किंग", reviewed: false },
  "placesToilet.seating": { text: "सुलभ बैठने की जगह", reviewed: false },
  "placesToilet.toilet": { text: "सुलभ शौचालय", reviewed: false },
  "placesToilet.yes": { text: "हाँ", reviewed: false },
  "placesToilet.no": { text: "नहीं", reviewed: false },
  "placesToilet.unknown": { text: "पता नहीं", reviewed: false },
  "placesToilet.checked": { text: "जाँच {date}", reviewed: false },
  "placesToilet.noReport": { text: "सफ़ाई की जानकारी नहीं है", reviewed: false },
  "placesToilet.report": { text: "{source} ने {date} को सफ़ाई की जानकारी दी", reviewed: false },
  "placesToilet.call": { text: "सुलभता की पूरी जानकारी नहीं है। जाने से पहले {phone} पर कॉल करें।", reviewed: false },
  "placesToilet.search": { text: "Google Maps पर सार्वजनिक शौचालय खोजें", reviewed: false },
};
