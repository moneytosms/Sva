// Push notification settings (#152). Copy never mentions health details: a push only says there is an update.
export const en = {
  "notifications.heading": "Notifications",
  "notifications.signedOut": "Sign in to get family updates on this device.",
  "notifications.devBuild": "Notifications work in the installed or production build.",
  "notifications.native": "In the Android app, dose reminders use the phone's alarms (Settings, Reminders). Family update notifications are not available in the Android app yet.",
  "notifications.unsupported": "This browser cannot show Sva notifications.",
  "notifications.needsInstall": "On iPhone, add Sva to your Home Screen first.",
  "notifications.installLink": "How to install Sva",
  "notifications.denied": "Notifications are blocked for Sva. You can allow them again in your browser's site settings.",
  "notifications.notConfigured": "Notifications are not set up on this server yet.",
  "notifications.explain": "A notification only says \"Sva: you have an update\", never health details. Delivery is best effort. Sva's server sends it.",
  "notifications.turnOn": "Turn on notifications",
  "notifications.turnOff": "Turn off",
  "notifications.on": "Notifications are on for this device.",
  "notifications.off": "Notifications are off for this device.",
  "notifications.failed": "Notifications could not be changed. Try again.",
  "notifications.working": "Working...",
} as const;

export type K = keyof typeof en;
