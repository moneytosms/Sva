import { Hono } from "hono";
import type { AppEnv } from "../app";
import type { Auth } from "../auth/betterAuth";
import { ipHash } from "../log";
import { clientIp, rateLimit } from "../ratelimit";

const FIFTEEN_MIN = 15 * 60 * 1000;

export function authRoutes(auth: Auth, secret: string): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  const keyFn = (c: Parameters<typeof clientIp>[0]) => ipHash(clientIp(c), secret).toString("hex");
  // Keyed per IP, so a demo room on one Wi-Fi shares these; Better Auth still allows 3 tries per code.
  r.post("/email-otp/send-verification-otp", rateLimit({ keyPrefix: "otp-send", max: 20, windowMs: FIFTEEN_MIN, keyFn }));
  r.post("/sign-in/email-otp", rateLimit({ keyPrefix: "otp-verify", max: 30, windowMs: FIFTEEN_MIN, keyFn }));
  r.on(["GET", "POST"], "/*", (c) => auth.handler(c.req.raw));
  return r;
}
