// The APK has no web push. Closed-app reminders use Android alarms (reminders.native.ts); caregiver alerts in the APK wait for the Telegram bot (#154).
// No FCM and no service worker in the APK.
export function nativePushSupport(): "local_only" {
  return "local_only";
}
