import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { createAuth } from "./auth/betterAuth";
import { closeDb, initDb } from "./db";
import { getEnv } from "./env";
import { createLogger } from "./log";
import { selectMailer } from "./mail/mailer";
import { registerOptionalChannels } from "./notify/index";
import { startJobs } from "./jobs";
import { startNotifyRuntime } from "./notify/scheduler";

const env = getEnv();
const logger = createLogger(undefined, env.LOG_LEVEL);
const db = initDb(env.DATABASE_URL);
const mailer = selectMailer(env, logger);
const auth = createAuth(db, env, mailer, logger);
const whatsappDemoConfigured = Boolean(env.WHATSAPP_ENABLED === "true" && env.WHATSAPP_PHONE_NUMBER_ID && env.WHATSAPP_ACCESS_TOKEN);
const app = createApp({
  db,
  logger,
  auth,
  secret: env.BETTER_AUTH_SECRET,
  mailer,
  admin: { apiInternalUrl: env.API_INTERNAL_URL, appOrigin: env.APP_ORIGIN, whatsappDemoConfigured },
});
registerOptionalChannels({ db, env, logger });
const notify = startNotifyRuntime({ db, logger, env });
if (env.NOTIFY_WORKER !== "off" && env.NODE_ENV !== "test") startJobs(db);

const server = serve({ fetch: app.fetch, port: env.PORT, hostname: env.HOST }, (info) => {
  logger.info("server listening", { meta: { port: info.port } });
});

let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  logger.info("shutting down", { meta: { signal } });
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await notify.stop();
  await closeDb();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
