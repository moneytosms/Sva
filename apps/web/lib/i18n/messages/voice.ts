import type { FeatureCatalog } from "../types";

const en = {
  "voice.listening.label": "Listening",
  "voice.listening.autoEnd": "{elapsed} of {limit}. Listening. I will stop when you pause.",
  "voice.listening.manual": "{elapsed} of {limit}. Press Stop when you have finished.",
} as const;

type K = keyof typeof en;

export const voice: FeatureCatalog<K> = {
  en,
  ml: {
    "voice.listening.label": { text: "കേൾക്കുന്നു", reviewed: false },
    "voice.listening.autoEnd": { text: "{elapsed} / {limit}. കേൾക്കുന്നു. നിങ്ങൾ നിർത്തുമ്പോൾ ഞാൻ സ്വയം നിർത്തും.", reviewed: false },
    "voice.listening.manual": { text: "{elapsed} / {limit}. സംസാരിച്ചു കഴിഞ്ഞാൽ നിർത്തുക അമർത്തുക.", reviewed: false },
  },
  hi: {
    "voice.listening.label": { text: "सुन रहा हूँ", reviewed: false },
    "voice.listening.autoEnd": { text: "{elapsed} / {limit}. सुन रहा हूँ। जब आप रुकेंगे, मैं अपने आप बंद कर दूँगा।", reviewed: false },
    "voice.listening.manual": { text: "{elapsed} / {limit}. बोलना पूरा होने पर रुकें दबाएँ।", reviewed: false },
  },
};
