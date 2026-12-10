import type { Auth } from "./auth/betterAuth";
import type { AppDb } from "./db";
import type { Logger } from "./log";
import type { Mailer } from "./mail/mailer";

export interface AppDeps {
  db: AppDb;
  logger: Logger;
  // Absent in tests that do not exercise sign-in; every request is then signed out.
  auth?: Auth;
  // HMAC key for ipHash in audit rows and rate-limit keys.
  secret?: string;
  // Absent in tests that do not send mail; admin invites then fail with PROVIDER_UNAVAILABLE.
  mailer?: Mailer;
  // Admin console settings; booleans only, never secrets.
  admin?: { apiInternalUrl: string; appOrigin: string; whatsappDemoConfigured: boolean };
}
