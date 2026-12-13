import { randomBytes } from "node:crypto";
import { z } from "zod";

const Raw = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().min(1).default("0.0.0.0"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  DATABASE_URL: z.string().min(1),
  SVA_KEYLESS_DEV: z.enum(["true", "false"]).default("false"),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  SVA_DOMAIN: z.string().min(1).default("localhost"),
  APP_ORIGIN: z.url().default("http://localhost:3000"),
  API_INTERNAL_URL: z.url().default("http://api:8000"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  SMTP_URL: z.string().regex(/^smtps?:\/\//).optional(),
  MAIL_FROM: z.string().min(3).max(200).optional(),
  SVA_ADMIN_EMAILS: z.string().default(""),
  NOTIFY_WORKER: z.enum(["on", "off"]).optional(),
  WHATSAPP_ENABLED: z.enum(["true", "false"]).default("false"),
  WHATSAPP_PHONE_NUMBER_ID: z.string().regex(/^\d{5,30}$/).optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().min(10).optional(),
  WHATSAPP_TEMPLATE_NAME: z.string().regex(/^[a-z0-9_]{1,512}$/).optional(),
  WHATSAPP_TEMPLATE_LANG: z.string().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/).default("en_US"),
  WHATSAPP_GRAPH_VERSION: z.string().regex(/^v\d{1,2}\.\d$/).optional(),
  WHATSAPP_ALLOWLIST: z.string().default(""),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.union([z.literal(""), z.string().regex(/^(mailto:|https:)/)]).optional(),
  // Telegram is optional; the keyless local stack runs without it.
  TELEGRAM_BOT_TOKEN: z
    .string()
    .regex(/^\d{5,20}:[A-Za-z0-9_-]{20,}$/)
    .optional(),
  // The deep link must fit the contract's t.me regex, so the username is 5 to 32 characters.
  TELEGRAM_BOT_USERNAME: z
    .string()
    .regex(/^[A-Za-z0-9_]{5,32}$/)
    .optional(),
  TELEGRAM_WEBHOOK_SECRET: z.string().min(16).max(256).optional(),
  TELEGRAM_MODE: z.enum(["webhook", "polling"]).optional(),
  // Unset approves no provider host and stores no credential; parsed where used.
  SVA_PROVIDER_HOSTS: z.string().optional(),
  SVA_PROVIDER_KEK: z.string().optional(),
  // Shared with the processing service; unset hides /internal/v1 and disables route probes.
  SVA_INTERNAL_TOKEN: z.string().optional(),
  // Optional Google Places API (New) proxy settings; unset disables live place search.
  GOOGLE_PLACES_API_KEY: z.string().min(20).optional(),
  PLACES_DAILY_CAP: z.coerce.number().int().min(1).max(100000).default(300),
});

// Meta's test number reaches at most 5 verified recipients (ADR 0010).
export const WHATSAPP_MAX_RECIPIENTS = 5;
const E164 = /^\+[1-9]\d{9,14}$/;

export type ServerEnv = Omit<z.infer<typeof Raw>, "SVA_KEYLESS_DEV" | "BETTER_AUTH_SECRET"> & {
  SVA_KEYLESS_DEV: boolean;
  BETTER_AUTH_SECRET: string;
};

export const ServerEnv = Raw.superRefine((e, ctx) => {
  const keyless = e.SVA_KEYLESS_DEV === "true";
  if (keyless && e.SVA_DOMAIN !== "localhost") {
    ctx.addIssue({ code: "custom", path: ["SVA_KEYLESS_DEV"], message: "SVA_KEYLESS_DEV is only allowed when SVA_DOMAIN is localhost" });
  }
  if (e.NODE_ENV === "production" && !keyless && (!e.SMTP_URL || !e.MAIL_FROM)) {
    ctx.addIssue({ code: "custom", path: ["SMTP_URL"], message: "SMTP_URL and MAIL_FROM are required in production" });
  }
  const wa = e.WHATSAPP_ALLOWLIST.split(",").map((x) => x.trim()).filter(Boolean);
  if (wa.length > WHATSAPP_MAX_RECIPIENTS || wa.some((x) => !E164.test(x))) {
    ctx.addIssue({ code: "custom", path: ["WHATSAPP_ALLOWLIST"], message: "WHATSAPP_ALLOWLIST takes at most 5 E.164 numbers" });
  }
  if (e.WHATSAPP_ENABLED === "true") {
    const need = ["WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN", "WHATSAPP_TEMPLATE_NAME", "WHATSAPP_GRAPH_VERSION"] as const;
    for (const k of need) if (!e[k]) ctx.addIssue({ code: "custom", path: [k], message: `${k} is required when WHATSAPP_ENABLED=true` });
    if (!wa.length) ctx.addIssue({ code: "custom", path: ["WHATSAPP_ALLOWLIST"], message: "WHATSAPP_ALLOWLIST is required when WHATSAPP_ENABLED=true" });
  }
  const vapid = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const;
  if (vapid.some((k) => e[k])) {
    for (const k of vapid) if (!e[k]) ctx.addIssue({ code: "custom", path: [k], message: `${k} is required when any VAPID_* is set` });
  }
  if (!keyless && !e.BETTER_AUTH_SECRET) {
    ctx.addIssue({ code: "custom", path: ["BETTER_AUTH_SECRET"], message: "BETTER_AUTH_SECRET is required (at least 32 characters)" });
  }
});

type Warn = (msg: string) => void;

export function loadEnv(raw: Record<string, string | undefined> = process.env, warn: Warn = console.warn): ServerEnv {
  const r = ServerEnv.safeParse(raw);
  if (!r.success) {
    const keys = r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid server environment: ${keys}`);
  }
  const e = r.data;
  let secret = e.BETTER_AUTH_SECRET;
  if (!secret) {
    // Keyless local Compose must boot without a .env; sessions do not survive a restart.
    secret = randomBytes(32).toString("base64url");
    warn("SVA_KEYLESS_DEV: using an ephemeral BETTER_AUTH_SECRET; sessions end on restart");
  }
  return { ...e, SVA_KEYLESS_DEV: e.SVA_KEYLESS_DEV === "true", BETTER_AUTH_SECRET: secret };
}

let cached: ServerEnv | undefined;

export function getEnv(): ServerEnv {
  cached ??= loadEnv();
  return cached;
}

export type TelegramEnv = Pick<
  ServerEnv,
  "TELEGRAM_BOT_TOKEN" | "TELEGRAM_BOT_USERNAME" | "TELEGRAM_WEBHOOK_SECRET" | "TELEGRAM_MODE"
>;

export interface TelegramConfig {
  token: string;
  username: string;
  webhookSecret: string | null;
  mode: "webhook" | "polling";
}

// A bot needs a token and a public username, because the deep link is built from the username.
// With a webhook secret the default is webhook; otherwise polling, which local development uses.
export function telegramConfig(env: TelegramEnv): TelegramConfig | null {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_BOT_USERNAME) return null;
  return {
    token: env.TELEGRAM_BOT_TOKEN,
    username: env.TELEGRAM_BOT_USERNAME,
    webhookSecret: env.TELEGRAM_WEBHOOK_SECRET ?? null,
    mode: env.TELEGRAM_MODE ?? (env.TELEGRAM_WEBHOOK_SECRET ? "webhook" : "polling"),
  };
}

export type VapidEnv = Pick<ServerEnv, "VAPID_PUBLIC_KEY" | "VAPID_PRIVATE_KEY" | "VAPID_SUBJECT">;

// Web Push is configured only when all three VAPID values are set; otherwise null.
export function pushConfig(env: VapidEnv): { publicKey: string; privateKey: string; subject: string } | null {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return null;
  return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT };
}

// Lowercased, de-duplicated admin emails from the comma-separated SVA_ADMIN_EMAILS.
export function adminEmails(env: Pick<ServerEnv, "SVA_ADMIN_EMAILS">): string[] {
  const xs = env.SVA_ADMIN_EMAILS.split(",").map((x) => x.trim().toLowerCase()).filter((x) => x.includes("@"));
  return [...new Set(xs)];
}
