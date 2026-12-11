export const en = {
  "voice.listening.label": "Listening",
  "voice.listening.autoEnd": "{elapsed} of {limit}. Listening. I will stop when you pause.",
  "voice.listening.manual": "{elapsed} of {limit}. Press Stop when you have finished.",
  "voice.settings.heading": "Talking with Ayu",
  "voice.bargeIn.label": "Let me interrupt Ayu",
  "voice.bargeIn.note": "Works best with headphones. On a loudspeaker Ayu may hear herself. Ayu stops and listens when you speak. Nothing is recorded or sent.",
  "voice.endSilence.legend": "How long Ayu waits after you stop talking",
  "voice.endSilence.quick": "Quick (0.7 s)",
  "voice.endSilence.normal": "Normal (0.9 s)",
  "voice.endSilence.slow": "Slow (1.3 s)",
  "voice.settings.saved": "Saved on this device.",
  "voice.bargeIn.go": "Go ahead, I am listening.",
  "voice.bargeIn.selfTrigger": "Ayu heard herself, so interrupting is off for now. Tap Stop speaking, or use headphones.",
  "voice.bargeIn.micOn": "Mic is on so you can interrupt",
} as const;

export type K = keyof typeof en;
