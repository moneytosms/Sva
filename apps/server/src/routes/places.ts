import { PlacesSearchRequest } from "@sva/contracts";
import { randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppEnv } from "../app";
import { createPlacesClient, type PlacesClient } from "../clients/places";
import type { AppDeps } from "../deps";
import { getEnv, type ServerEnv } from "../env";
import { AppError } from "../errors";
import { ipHash } from "../log";
import { clientIp, rateLimit } from "../ratelimit";

export type PlacesEnv = Pick<ServerEnv, "GOOGLE_PLACES_API_KEY" | "PLACES_DAILY_CAP">;

export interface PlacesRouteOptions {
  env?: () => PlacesEnv;
  now?: () => number;
}

const PlacesEnvFallback = z.object({
  GOOGLE_PLACES_API_KEY: z.string().min(20).optional(),
  PLACES_DAILY_CAP: z.coerce.number().int().min(1).max(100000).default(300),
});

function readPlacesEnv(): PlacesEnv {
  // Production validates the full environment at boot; unit tests without DATABASE_URL read Places vars directly.
  if (process.env.DATABASE_URL && (process.env.BETTER_AUTH_SECRET || process.env.SVA_KEYLESS_DEV === "true")) {
    return getEnv();
  }
  const parsed = PlacesEnvFallback.safeParse(process.env);
  if (!parsed.success) return { GOOGLE_PLACES_API_KEY: undefined, PLACES_DAILY_CAP: 300 };
  return parsed.data;
}

class DailyCap {
  private day = "";
  private count = 0;

  constructor(private readonly now: () => number) {}

  consume(limit: number): { ok: true } | { ok: false; retryAfterSec: number } {
    const t = this.now();
    const today = new Date(t).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.count = 0;
    }
    if (this.count >= limit) {
      const nextMidnight = Date.UTC(
        new Date(t).getUTCFullYear(),
        new Date(t).getUTCMonth(),
        new Date(t).getUTCDate() + 1,
      );
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((nextMidnight - t) / 1000)) };
    }
    this.count += 1;
    return { ok: true };
  }
}

export function placesRoutes(
  deps: AppDeps,
  client?: PlacesClient,
  opts: PlacesRouteOptions = {},
): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  const secret = deps.secret ?? randomBytes(32).toString("hex");
  const now = opts.now ?? Date.now;
  const env = opts.env ?? readPlacesEnv;
  const daily = new DailyCap(now);
  const keyFn = (c: Context) => ipHash(clientIp(c), secret).toString("hex");

  r.post(
    "/places/search",
    rateLimit({ keyPrefix: "places", max: 10, windowMs: 60_000, keyFn, now }),
    async (c) => {
      const parsed = PlacesSearchRequest.safeParse(await c.req.json().catch(() => null));
      if (!parsed.success) {
        throw new AppError("INVALID_INPUT", "Some details were not valid.");
      }
      const cfg = env();
      const apiKey = cfg.GOOGLE_PLACES_API_KEY?.trim();
      if (!apiKey) {
        throw new AppError("PROVIDER_UNAVAILABLE", "Live place search is not configured.");
      }
      const cap = daily.consume(cfg.PLACES_DAILY_CAP);
      if (!cap.ok) {
        throw new AppError("RATE_LIMITED", "Daily place search limit reached. Please try again tomorrow.", {
          retryable: true,
          headers: { "Retry-After": String(cap.retryAfterSec) },
        });
      }
      const places = client ?? createPlacesClient(apiKey);
      try {
        const result = await places.search(parsed.data, c.req.raw.signal);
        c.header("Cache-Control", "no-store");
        return c.json(result);
      } catch (cause) {
        throw new AppError("PROVIDER_UNAVAILABLE", "Live place search is temporarily unavailable.", {
          retryable: true,
          cause,
        });
      }
    },
  );

  return r;
}
