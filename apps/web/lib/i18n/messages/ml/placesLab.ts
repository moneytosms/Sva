import type { FeatureCatalog } from "../../types";
import type { K } from "../en/placesLab";

export const ml: FeatureCatalog<K>["ml"] = {
  "placesLab.title": { text: "ഡയഗ്നോസ്റ്റിക് ലാബുകൾ", reviewed: false },
  "placesLab.external": { text: "ഔദ്യോഗിക വെബ്‌സൈറ്റ് തുറക്കും", reviewed: false },
  "placesLab.search": { text: "NABL അംഗീകൃത ലാബുകൾ തിരയുക (ഔദ്യോഗികം)", reviewed: false },
  "placesLab.unknown": { text: "Sva അംഗീകാരം പരിശോധിച്ചിട്ടില്ല. NABL വെബ്‌സൈറ്റിൽ പരിശോധിക്കുക.", reviewed: false },
  "placesLab.expired": { text: "അവസാനം പരിശോധിച്ചതനുസരിച്ച് NABL സർട്ടിഫിക്കറ്റ് {certificate} {date} ന് കാലഹരണപ്പെട്ടു. NABL വെബ്‌സൈറ്റ് പരിശോധിക്കുക.", reviewed: false },
  "placesLab.valid": { text: "NABL സർട്ടിഫിക്കറ്റ് {certificate}, {date} വരെ സാധുതയുണ്ട്.", reviewed: false },
  "placesLab.scope": { text: "നിങ്ങളുടെ പരിശോധന അംഗീകാരപരിധിയിൽ വരുമോ എന്ന് NABL വെബ്‌സൈറ്റിൽ പരിശോധിക്കുക.", reviewed: false },
  "placesLab.call": { text: "നിങ്ങൾക്കാവശ്യമായ പരിശോധന നടത്തുന്നുണ്ടോ എന്ന് ആദ്യം വിളിച്ച് ഉറപ്പാക്കുക.", reviewed: false },
};
