import { createDb, user } from "@sva/db";
import { eq } from "drizzle-orm";
import { getEnv } from "../src/env";
import { enqueueDemoNudge, isWhatsappEnabled } from "../src/notify/whatsapp";

const i = process.argv.indexOf("--email");
const email = i > 0 ? process.argv[i + 1]?.trim().toLowerCase() : undefined;
const env = getEnv();
if (!email) {
  console.error("usage: npm run demo:wa-nudge -- --email <tester email>");
  process.exit(2);
}
if (!isWhatsappEnabled(env)) {
  console.error("WhatsApp demo channel is off. Set WHATSAPP_ENABLED=true and the WHATSAPP_* settings.");
  process.exit(1);
}
const { db, close } = createDb(env.DATABASE_URL, { max: 1 });
try {
  const u = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  const uid = u[0]?.id;
  if (!uid) {
    console.error("No account with that email.");
    process.exit(1);
  }
  const hour = Math.floor(Date.now() / 3_600_000);
  const r = await enqueueDemoNudge(db, { userId: uid, dedupeKey: `demo_wa:${uid}:${hour}` }, env);
  if (!r.ok) {
    console.error(`Not queued: ${r.reason}. The tester needs an allowlisted phone and the whatsapp_demo flag must be on.`);
    process.exit(1);
  }
  console.log(`demo channel, content-free. ${r.created ? "queued" : "already queued this hour"}: ${r.id}`);
} finally {
  await close();
}
