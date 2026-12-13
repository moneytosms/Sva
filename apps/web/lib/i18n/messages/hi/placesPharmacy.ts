import type { FeatureCatalog } from "../../types";
import type { K } from "../en/placesPharmacy";

export const hi: FeatureCatalog<K>["hi"] = {
  "placesPharmacy.janAushadhi": { text: "जन औषधि केंद्र", reviewed: false },
  "placesPharmacy.pharmacy": { text: "24 घंटे की फ़ार्मेसी", reviewed: true },
  "placesPharmacy.external": { text: "सरकार की आधिकारिक वेबसाइट खुलेगी", reviewed: false },
  "placesPharmacy.locator": { text: "आधिकारिक जन औषधि लोकेटर पर केंद्र खोजें", reviewed: false },
  "placesPharmacy.kendra": { text: "जन औषधि केंद्र। दवाएँ और कीमतें बदल सकती हैं। जाने से पहले फ़ोन करें।", reviewed: false },
  "placesPharmacy.hours": { text: "{sourceTitle} के अनुसार 24 घंटे खुला है। पहले फ़ोन करके पुष्टि करें।", reviewed: false },
  "placesPharmacy.unknown": { text: "समय प्रकाशित नहीं है। पहले फ़ोन करें।", reviewed: false },
};
