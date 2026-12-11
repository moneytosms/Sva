// Dev-only, idempotent, synthetic data. Run: DATABASE_URL=... npm run seed:dev
import { createDb, newId, user, careLinks, type Db } from "@sva/db";
import { and, eq } from "drizzle-orm";
import type { AuthUser } from "../src/auth/middleware";
import { acceptInvite, createInvite, registerSubject } from "../src/services/care";

const url = process.env.DATABASE_URL ?? "";
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
// "db" is the compose service name for the local stack.
if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1", "::1", "[::1]", "db"].includes(host)) {
  console.error("seed:dev refused: needs NODE_ENV != production and a local DATABASE_URL host.");
  process.exit(1);
}

const SECRET = "seed-dev-invite-secret"; // only hashes the short-lived invites made below
const RAGHAVAN = "00000000-0000-4000-8000-0000000a0001";
const MEERA_SUBJECT = "00000000-0000-4000-8000-0000000a0002";

const { db, close } = createDb(url, { max: 2 });

async function ensureUser(email: string, name: string): Promise<AuthUser> {
  const [u] = await db.select().from(user).where(eq(user.email, email)).limit(1);
  const id = u?.id ?? newId();
  if (!u) await db.insert(user).values({ id, name, email, emailVerified: true, role: "user" });
  return { id, email, name, role: "user", locale: null, timezone: null };
}

async function ensureLink(owner: AuthUser, subjectId: string, grantee: AuthUser, relation: string, scopes: ("view_summary" | "view_adherence" | "receive_sos" | "receive_missed_dose")[]) {
  const [have] = await (db as Db)
    .select({ id: careLinks.id })
    .from(careLinks)
    .where(and(eq(careLinks.subjectId, subjectId), eq(careLinks.granteeUserId, grantee.id), eq(careLinks.status, "active")))
    .limit(1);
  if (have) return;
  const inv = await db.transaction((tx) => createInvite(tx, { user: owner }, SECRET, { subjectId, scopes, relation }));
  await acceptInvite(db, { user: grantee }, SECRET, inv.token);
}

try {
  const arjun = await ensureUser("arjun@example.test", "Arjun");
  const nurse = await ensureUser("nurse@example.test", "Nurse Latha");
  const meera = await ensureUser("meera@example.test", "Meera");
  await db.transaction((tx) => registerSubject(tx, { user: arjun }, { id: RAGHAVAN, displayName: "Raghavan", synthetic: true, relation: "Father" }));
  await db.transaction((tx) => registerSubject(tx, { user: meera }, { id: MEERA_SUBJECT, displayName: "Meera", synthetic: true }));
  await ensureLink(meera, MEERA_SUBJECT, arjun, "Son", ["view_summary", "view_adherence", "receive_sos"]);
  await ensureLink(arjun, RAGHAVAN, nurse, "Nurse", ["view_summary", "view_adherence", "receive_missed_dose"]);
  process.stdout.write(`seeded (synthetic):
  arjun@example.test  Arjun        manages Raghavan (Father); Son of Meera
  nurse@example.test  Nurse Latha  Nurse for Raghavan
  meera@example.test  Meera        phone owner; Arjun is her Son
Sign in: enter the email, then read the 6-digit code from the server log
(\`[dev mailer] sign-in code for <email>: ...\`, e.g. docker compose logs -f server).
That needs the dev mailer: SVA_KEYLESS_DEV=true or NODE_ENV=development, no SMTP_URL.
`);
} finally {
  await close();
}
