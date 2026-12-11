// Telegram account linking (#154). Copy never implies encryption and never promises delivery.
export const en = {
  "telegram.heading": "Telegram",
  "telegram.signedOut": "Sign in to connect Telegram.",
  "telegram.loading": "Checking Telegram...",
  "telegram.notConfigured": "Telegram is not set up on this server yet.",
  "telegram.explain": "Telegram chats are not end-to-end encrypted. Sva sends only short updates, such as a reminder or an SOS alert, and never your full records.",
  "telegram.connect": "Connect Telegram",
  "telegram.preparing": "Preparing a link...",
  "telegram.open": "Open Telegram",
  "telegram.waiting": "Tap Start in Telegram, then choose Check again.",
  "telegram.check": "Check again",
  "telegram.expired": "That link expired. Make a new one.",
  "telegram.linked": "Telegram is connected.",
  "telegram.linkedOn": "Connected on {date}.",
  "telegram.disconnect": "Disconnect Telegram",
  "telegram.disconnecting": "Disconnecting...",
  "telegram.disconnected": "Telegram is disconnected.",
  "telegram.failed": "That did not work. Try again.",
} as const;

export type K = keyof typeof en;
