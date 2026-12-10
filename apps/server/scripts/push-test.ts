import { getEnv } from "../src/env";
import { closeDb, initDb } from "../src/db";
import { createLogger } from "../src/log";
import { createPushChannel } from "../src/notify/push";

const recipientUserId = process.argv[2]?.trim();
if (!recipientUserId) {
  console.error("usage: npm run push:test -- <user id>");
  process.exit(1);
}

const env = getEnv();
const logger = createLogger(
  (l) => process.stderr.write(`${l}\n`),
  env.LOG_LEVEL,
);
const db = initDb(env.DATABASE_URL, { max: 1 });
try {
  const channel = createPushChannel({ db, env, logger });
  const result = await channel.send(
    { template: "generic_update", title: "", body: "", priority: 1 },
    { recipientUserId, locale: "en" },
  );
  process.stdout.write(`${JSON.stringify(result)}\n`);
} finally {
  await closeDb();
}
