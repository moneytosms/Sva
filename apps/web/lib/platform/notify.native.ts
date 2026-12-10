// The APK has no web push. Closed-app reminders use Android alarms (reminders.native.ts); caregiver alerts use Telegram.
// No FCM and no service worker in the APK.
export function nativePushSupport(): "local_only" {
  return "local_only";
}
