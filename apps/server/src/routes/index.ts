import type { Hono } from "hono";
import type { AppEnv } from "../app";
import type { AppDeps } from "../deps";
import { randomBytes } from "node:crypto";
import { adminRoutes } from "./admin";
import { authRoutes } from "./auth";
import { bloodRequestRoutes } from "./bloodRequests";
import { circleRoutes } from "./circle";
import { donorRoutes } from "./donor";
import { doseRoutes } from "./doses";
import { emergencyCardRoutes } from "./emergencyCard";
import { healthRoutes } from "./health";
import { inboxRelayRoutes } from "./inbox-relay";
import { internalRoutes } from "./internal";
import { inviteRoutes } from "./invites";
import { linkRoutes } from "./links";
import { meRoutes } from "./me";
import { placesRoutes } from "./places";
import { providerRoutes } from "./providers";
import { pushRoutes } from "./push";
import { sosRoutes } from "./sos";
import { subjectRoutes } from "./subjects";
import { summaryRoutes } from "./summary";
import { telegramRoutes } from "./telegram";

// Each feature ticket appends its mount here.
export function mountRoutes(app: Hono<AppEnv>, deps: AppDeps): void {
  const secret = deps.secret ?? randomBytes(32).toString("hex");
  app.route("/api/v1", healthRoutes(deps));
  if (deps.auth) app.route("/api/auth", authRoutes(deps.auth, secret));
  app.route("/api/v1", meRoutes(deps, secret));
  app.route("/api/v1", pushRoutes(deps, secret));
  app.route("/api/v1", subjectRoutes(deps, secret));
  app.route("/api/v1", inviteRoutes(deps, secret));
  app.route("/api/v1", inboxRelayRoutes(deps));
  app.route("/api/v1", linkRoutes(deps, secret));
  app.route("/api/v1", summaryRoutes(deps, secret));
  app.route("/api/v1", circleRoutes(deps, secret));
  app.route("/api/v1", sosRoutes(deps, secret));
  app.route("/api/v1", emergencyCardRoutes(deps, secret));
  app.route("/api/v1", doseRoutes(deps, secret));
  app.route("/api/v1", donorRoutes(deps, secret));
  app.route("/api/v1", bloodRequestRoutes(deps, secret));
  app.route("/api/v1", adminRoutes(deps, secret));
  app.route("/api/v1", providerRoutes(deps, secret));
  app.route("/api/v1", placesRoutes(deps));
  app.route("/internal/v1", internalRoutes(deps));
  // Mounted at the root: the bot webhook is /api/telegram/webhook, outside /api/v1 (ADR 0010).
  app.route("/", telegramRoutes(deps, secret));
}
