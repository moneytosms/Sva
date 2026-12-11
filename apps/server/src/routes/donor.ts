import { GetDonorResponse, LogDonationRequest, PutDonorRequest } from "@sva/contracts";
import { Hono } from "hono";
import type { AppEnv } from "../app";
import { requireAuth } from "../auth/middleware";
import type { AppDeps } from "../deps";
import { AppError } from "../errors";
import { rateLimit } from "../ratelimit";
import { deleteDonation, getDonor, logDonation, putDonor, withdrawDonor } from "../services/donor";
import { actorOf, idParam } from "./subjects";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function donorRoutes(deps: AppDeps, secret: string): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  // 30 per minute per account across all donor routes.
  r.use("/donor/*", requireAuth, rateLimit({ keyPrefix: "donor", max: 30, windowMs: 60_000, keyFn: (c) => (c.get("user") as { id: string }).id }));

  const read = async (c: Parameters<typeof actorOf>[0]) =>
    GetDonorResponse.parse(await deps.db.transaction((tx) => getDonor(tx, actorOf(c, secret))));

  r.put("/donor", async (c) => {
    const raw: unknown = await c.req.json().catch(() => null);
    // Missing or false consent is its own error; nothing else is read or written.
    const consent = isObj(raw) && isObj(raw.consent) ? raw.consent : null;
    if (!consent || consent.granted !== true || consent.purpose !== "donor_listing") {
      throw new AppError("CONSENT_REQUIRED", "Please agree to join the donor circle first.");
    }
    const p = PutDonorRequest.safeParse(raw);
    if (!p.success) throw new AppError("INVALID_INPUT", "Some details were not valid.");
    await deps.db.transaction((tx) => putDonor(tx, actorOf(c, secret), p.data));
    return c.json(await read(c));
  });

  r.get("/donor", async (c) => c.json(await read(c)));

  r.post("/donor/donations", async (c) => {
    const p = LogDonationRequest.safeParse(await c.req.json().catch(() => null));
    if (!p.success) throw new AppError("INVALID_INPUT", "Some details were not valid.");
    const res = await deps.db.transaction((tx) => logDonation(tx, actorOf(c, secret), p.data.date));
    return c.json(res.entry, res.created ? 201 : 200);
  });

  r.delete("/donor/donations/:id", async (c) => {
    await deps.db.transaction((tx) => deleteDonation(tx, actorOf(c, secret), idParam(c.req.param("id"))));
    return c.body(null, 204);
  });

  r.delete("/donor", async (c) => {
    await deps.db.transaction((tx) => withdrawDonor(tx, actorOf(c, secret)));
    return c.body(null, 204);
  });

  return r;
}
