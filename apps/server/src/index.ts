import { serve } from "@hono/node-server";
import { createApp } from "./app";
import { createAuth } from "./auth/betterAuth";
import { closeDb, initDb } from "./db";
import { getEnv, telegramConfig } from "./env";
import { createLogger } from "./log";
import { selectMailer } from "./mail/mailer";
import { registerOptionalChannels } from "./notify/index";
import { startJobs } from "./jobs";
import { startNotifyRuntime } from "./notify/scheduler";
import { startTelegramBot } from "./telegram/bot";
import { registerTelegram } from "./telegram/notify";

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
// Without a token and username the bot never starts; keyless local runs stay unaffected.
const telegramCfg = telegramConfig(env);
const telegram = telegramCfg && env.NODE_ENV !== "test" ? startTelegramBot({ db, logger }, telegramCfg) : null;
if (telegram) registerTelegram({ db, logger, appOrigin: env.APP_ORIGIN }, telegram);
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
  await telegram?.stop();
  await notify.stop();
  await closeDb();
  process.exit(0);
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
