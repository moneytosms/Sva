export const en = {
  "ayuCircle.title": "Care circle status",
  "ayuCircle.device": "Care-circle updates need the Sva server. Change this in Settings > Processing.",
  "ayuCircle.signIn": "Sign in to see your care circle.",
  "ayuCircle.empty": "No one in your care circle shares with you yet.",
  "ayuCircle.shared": "Shared {age}",
  "ayuCircle.check": "Send a check-in",
  "ayuCircle.text": "Hi {name}, checking in. How are you today?",
  "ayuCircle.revoked": "You no longer have access to {name}'s updates.",
  "ayuCircle.notice": "This opens your messaging app. Sva does not send it.",
  "ayuCircle.send": "Send",
  "ayuCircle.copy": "Copy message",
  "ayuCircle.copied": "Message copied.",
  "ayuCircle.message": "Message",
  "ayuCircle.channel": "Choose an app",
} as const;

export type K = keyof typeof en;
