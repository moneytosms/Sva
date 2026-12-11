export const en = {
  "dosesNudge.title": "Not-reported nudges",
  "dosesNudge.intro": "Caregivers with alert permission will not receive not-reported nudges for muted medicines.",
  "dosesNudge.muteMeta": "Mute not-reported nudges for this medicine",
  "dosesNudge.empty": "No medicines to show yet.",
  "dosesNudge.signedOut": "Sign in to send dose nudges to your caregivers.",
  "dosesNudge.loadFailed": "Could not load nudge settings. Try again later.",
  "dosesNudge.saveFailed": "Could not save this change. Try again.",
} as const;

export type K = keyof typeof en;
