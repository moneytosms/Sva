import { CARE_SCOPES, type CareScope } from "@sva/contracts";
import { bloodRequestMatches, bloodRequests, careLinks, subjects } from "@sva/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/middleware";
import type { DbTx } from "../dbtx";
import { AppError } from "../errors";

// Actions only the subject's owner may take, on top of every care scope.
export const OWNER_ACTIONS = ["manage_circle", "subject.update", "subject.erase", "sos.trigger", "sos.cancel", "summary.publish"] as const;
export type OwnerAction = (typeof OWNER_ACTIONS)[number];
// "donor.manage" is self-service on the caller's own donor data: never another user, never an admin.
// "blood_request.*" take a request id as subject: owner or matched donor, see canBlood.
export const BLOOD_ACTIONS = ["blood_request.create", "blood_request.read", "blood_request.respond", "blood_request.close"] as const;
export type AuthAction = CareScope | OwnerAction | "admin.manage" | "donor.manage" | (typeof BLOOD_ACTIONS)[number];

const isScope = (a: AuthAction): a is CareScope => (CARE_SCOPES as readonly string[]).includes(a);

async function canBlood(db: DbTx, u: AuthUser, action: (typeof BLOOD_ACTIONS)[number], requestId?: string): Promise<boolean> {
  if (u.role === "admin") return false;
  if (action === "blood_request.create") return requestId === undefined;
  if (!requestId) return false;
  const [r] = await db.select({ owner: bloodRequests.requesterUserId }).from(bloodRequests).where(eq(bloodRequests.id, requestId)).limit(1);
  if (!r) return false;
  const owner = r.owner === u.id;
  if (action === "blood_request.close") return owner;
  if (owner) return action === "blood_request.read";
  const [m] = await db
    .select({ id: bloodRequestMatches.id })
    .from(bloodRequestMatches)
    .where(and(eq(bloodRequestMatches.requestId, requestId), eq(bloodRequestMatches.donorUserId, u.id)))
    .limit(1);
  return Boolean(m);
}

// The only place that decides access. Admins never act on subject data (ADR 0005).
export async function can(db: DbTx, u: AuthUser | null, action: AuthAction, subjectId?: string): Promise<boolean> {
  if (!u) return false;
  if (action === "admin.manage") return u.role === "admin";
  if (action === "donor.manage") return u.role !== "admin" && (subjectId === undefined || subjectId === u.id);
  if ((BLOOD_ACTIONS as readonly string[]).includes(action)) return canBlood(db, u, action as (typeof BLOOD_ACTIONS)[number], subjectId);
  if (u.role === "admin" || !subjectId) return false;

  const [s] = await db
    .select({ owner: subjects.ownerUserId, claimedBy: subjects.claimedByUserId })
    .from(subjects)
    .where(and(eq(subjects.id, subjectId), isNull(subjects.erasedAt)))
    .limit(1);
  if (!s) return false;
  if (s.owner === u.id) return true;
  if (!isScope(action)) return false;
  if (s.claimedBy === u.id) return true;

  const [link] = await db
    .select({ id: careLinks.id })
    .from(careLinks)
    .where(
      and(
        eq(careLinks.subjectId, subjectId),
        eq(careLinks.granteeUserId, u.id),
        eq(careLinks.status, "active"),
        sql`${careLinks.scopes} @> ARRAY[${action}]::text[]`,
      ),
    )
    .limit(1);
  return Boolean(link);
}

export async function assertCan(db: DbTx, u: AuthUser | null, action: AuthAction, subjectId?: string): Promise<void> {
  if (!u) throw new AppError("UNAUTHENTICATED", "Please sign in.");
  if (!(await can(db, u, action, subjectId))) throw new AppError("FORBIDDEN", "You do not have access to this.");
}
