import {
  BloodRequestDetailResponse,
  BloodRequestListResponse,
  BloodRequestSummary,
  CloseBloodRequest,
  CloseBloodRequestResponse,
  CreateBloodRequest,
  RespondBloodRequest,
} from "@sva/contracts";
import { Hono, type Context } from "hono";
import type { AppEnv } from "../app";
import { requireAuth } from "../auth/middleware";
import type { AppDeps } from "../deps";
import { AppError } from "../errors";
import { rateLimit } from "../ratelimit";
import { close, createRequest, eraseRequesterData, listForDonor, listMine, respond, viewFor } from "../services/blood";
import { registerUserErasureHook } from "../services/erasure";
import { actorOf, idParam } from "./subjects";

registerUserErasureHook(eraseRequesterData);

type Schema<T> = { safeParse(v: unknown): { success: true; data: T } | { success: false } };

// An empty body is allowed only when the caller passes a default for it.
async function body<T>(c: Context<AppEnv>, schema: Schema<T>, empty?: T): Promise<T> {
  const raw = await c.req.text();
  if (raw === "" && empty !== undefined) return empty;
  let json: unknown = null;
  try {
    json = JSON.parse(raw);
  } catch {
    // falls through to the validation error
  }
  const p = schema.safeParse(json);
  if (!p.success) throw new AppError("INVALID_INPUT", "Some details were not valid.");
  return p.data;
}

export function bloodRequestRoutes(deps: AppDeps, secret: string): Hono<AppEnv> {
  const r = new Hono<AppEnv>();
  const guard = [requireAuth, rateLimit({ keyPrefix: "blood", max: 30, windowMs: 60_000, keyFn: (c) => (c.get("user") as { id: string }).id })] as const;
  r.use("/blood-requests", ...guard);
  r.use("/blood-requests/*", ...guard);
  r.use("/donor/requests", ...guard);

  r.post("/blood-requests", async (c) => {
    const b = await body(c, CreateBloodRequest);
    const v = await deps.db.transaction((tx) => createRequest(tx, actorOf(c, secret), b, new Date()));
    return c.json(BloodRequestSummary.parse(v), 201);
  });

  r.get("/blood-requests", async (c) =>
    c.json(BloodRequestListResponse.parse(await deps.db.transaction((tx) => listMine(tx, actorOf(c, secret), new Date())))),
  );

  r.get("/donor/requests", async (c) =>
    c.json(BloodRequestListResponse.parse(await deps.db.transaction((tx) => listForDonor(tx, actorOf(c, secret), new Date())))),
  );

  r.get("/blood-requests/:id", async (c) => {
    const id = idParam(c.req.param("id"));
    return c.json(BloodRequestDetailResponse.parse(await deps.db.transaction((tx) => viewFor(tx, actorOf(c, secret), id, new Date()))));
  });

  r.post("/blood-requests/:id/respond", async (c) => {
    const id = idParam(c.req.param("id"));
    const b = await body(c, RespondBloodRequest);
    return c.json(BloodRequestSummary.parse(await deps.db.transaction((tx) => respond(tx, actorOf(c, secret), id, b.response, new Date()))));
  });

  r.post("/blood-requests/:id/close", async (c) => {
    const id = idParam(c.req.param("id"));
    const b = await body(c, CloseBloodRequest, {});
    return c.json(CloseBloodRequestResponse.parse(await deps.db.transaction((tx) => close(tx, actorOf(c, secret), id, b.fulfilled === true, new Date()))));
  });

  return r;
}
