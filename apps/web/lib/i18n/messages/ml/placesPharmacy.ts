import type { FeatureCatalog } from "../../types";
import type { K } from "../en/placesPharmacy";

export const ml: FeatureCatalog<K>["ml"] = {
  "placesPharmacy.janAushadhi": { text: "ജൻ ഔഷധി കേന്ദ്രങ്ങൾ", reviewed: false },
  "placesPharmacy.pharmacy": { text: "24 മണിക്കൂർ ഫാർമസികൾ", reviewed: true },
  "placesPharmacy.external": { text: "സർക്കാരിന്റെ ഔദ്യോഗിക വെബ്‌സൈറ്റ് തുറക്കും", reviewed: false },
  "placesPharmacy.locator": { text: "ഔദ്യോഗിക ജൻ ഔഷധി ലൊക്കേറ്ററിൽ കേന്ദ്രം കണ്ടെത്തുക", reviewed: false },
  "placesPharmacy.kendra": { text: "ജൻ ഔഷധി കേന്ദ്രം. മരുന്നുകളും വിലകളും മാറാം. പോകും മുമ്പ് വിളിക്കുക.", reviewed: false },
  "placesPharmacy.hours": { text: "{sourceTitle} പ്രകാരം 24 മണിക്കൂറും തുറക്കും. വിളിച്ച് ഉറപ്പാക്കുക.", reviewed: false },
  "placesPharmacy.unknown": { text: "സമയം പ്രസിദ്ധീകരിച്ചിട്ടില്ല. ആദ്യം വിളിക്കുക.", reviewed: false },
};
