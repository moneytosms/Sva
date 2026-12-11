export const en = {
  "account.heading": "Account",
  "account.loading": "Checking account",
  "account.signIn.emailLabel": "Email address",
  "account.signIn.sendCode": "Send code",
  "account.signIn.codeSent":
    "We sent a 6-digit code to {email}. Enter it below. The code expires in 10 minutes.",
  "account.signIn.codeLabel": "6-digit code",
  "account.signIn.verify": "Sign in",
  "account.signIn.verifying": "Checking code",
  "account.signIn.changeEmail": "Change email",
  "account.signIn.processing":
    "Account sign-in runs on the Sva server. Your health records stay on this device.",
  "account.signedIn.asEmail": "Signed in as {email}",
  "account.signedIn.admin": "Admin",
  "account.signedIn.adminConsole": "Open admin console",
  "account.signedIn.signOut": "Sign out",
  "account.signedIn.signingOut": "Signing out",
  "account.delete.start": "Delete my server account",
  "account.delete.copy":
    "Deletes your account, caregiver links, shared summaries, push/Telegram links and donor profile from the Sva server. Health records on this device are not touched. This cannot be undone.",
  "account.delete.confirm": "Yes, delete my server account",
  "account.delete.deleting": "Deleting server account",
  "account.delete.cancel": "Cancel",
  "account.delete.done":
    "Your server account was deleted. Health records on this device are still here.",
  "account.error.invalidEmail": "Enter a valid email address.",
  "account.error.invalidCode":
    "That code did not match. Check the newest email and try again.",
  "account.error.codeExpired":
    "That code can no longer be used. Send a new code.",
  "account.error.rateLimited":
    "Too many attempts. Wait a few minutes and try again.",
  "account.error.network":
    "Could not reach the Sva server. You can keep using Sva on this device and try again later.",
  "account.error.generic":
    "Something went wrong on the Sva server. Nothing on this device was changed.",
  "account.onboardingLink": "Sign in to connect your family (optional)",
  "account.settings.title": "Settings",
  "account.signIn.step1": "Step 1 of 2: your email",
  "account.signIn.step2": "Step 2 of 2: the 6-digit code",
  "account.signIn.subtitle":
    "Sign in to connect family caregivers, dependants, or the blood donor circle.",
  "account.gate.heading": "Sign in to open this page",
  "account.gate.copy":
    "Family sharing, dependants, and the blood donor circle need an account. Your local health records stay on this device.",
  "account.gate.signIn": "Sign in",
} as const;

export type K = keyof typeof en;
