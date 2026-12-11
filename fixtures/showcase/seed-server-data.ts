import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import type { AuthUser } from "../../apps/server/src/auth/middleware";
import { audit } from "../../apps/server/src/audit";
import { acceptInvite, createInvite, registerSubject } from "../../apps/server/src/services/care";
import { putDonor } from "../../apps/server/src/services/donor";
import type { Db } from "../../packages/db/src/index";
import { showcase } from "../../apps/web/lib/showcase/data";

// Use the server's installed package instances; this entry point lives outside its package.
const fromServer = createRequire(new URL("../../apps/server/package.json", import.meta.url));
const { careLinks, createDb, donorProfiles, newId, subjects, user }: typeof import("../../packages/db/src/index") =
  fromServer("@sva/db");
const { and, eq }: typeof import("../../apps/server/node_modules/drizzle-orm") = fromServer("drizzle-orm");
const contracts: typeof import("../../contracts/ts/src/index") = fromServer("@sva/contracts");

const { ammachi } = showcase.profiles;
const { arjun, rahul } = showcase.accounts;
const SCOPES = ["view_summary", "view_adherence", "receive_sos"] as const;
type RehearsalUser = { email: string; phone: string; name: string; locale: "en-IN" | "ml-IN" };

async function ensureAccount(db: Db, fixture: RehearsalUser): Promise<AuthUser> {
  return db.transaction(async (tx) => {
    const id = newId();
    const { email, phone, name, locale } = fixture;
    const [insert] = await tx.insert(user).values({
      id, email, phone, name, locale, timezone: showcase.timeZone, role: "user", emailVerified: true,
    }).onConflictDoNothing({ target: user.email }).returning();
    const [existing] = insert ? [] : await tx.select().from(user).where(eq(user.email, email)).limit(1);
    const row = insert ?? existing;
    if (!row || row.deletedAt || row.banned || row.role !== "user" || (row.phone !== phone && row.phone !== null)) {
      throw new Error("Rehearsal account conflicts with an existing account");
    }
    if (insert || row.phone === null) {
      if (!insert) await tx.update(user).set({ phone }).where(eq(user.id, row.id));
      await audit(tx, {
        actorUserId: row.id,
        actorRole: "user",
        action: "showcase.account_seed",
        outcome: "ok",
        resourceType: "account",
        resourceId: row.id,
      });
    }
    return { id: row.id, email, name: row.name, role: "user", locale: row.locale, timezone: row.timezone };
  });
}

async function ensureCircle(db: Db, owner: AuthUser, grantee: AuthUser) {
  const subjectId = ammachi.id;
  const [subject] = await db.select().from(subjects).where(eq(subjects.id, subjectId)).limit(1);
  if (!subject) {
    await db.transaction((tx) =>
      registerSubject(tx, { user: owner }, { id: subjectId, displayName: ammachi.displayName, synthetic: true }),
    );
  } else if (subject.ownerUserId !== owner.id || subject.erasedAt || !subject.synthetic) {
    throw new Error("The rehearsal subject belongs to another account");
  }

  const [existing] = await db.select().from(careLinks).where(and(
    eq(careLinks.subjectId, subjectId),
    eq(careLinks.granteeUserId, grantee.id),
    eq(careLinks.status, "active"),
  )).limit(1);
  if (existing) {
    if (!SCOPES.every((scope) => existing.scopes.includes(scope))) throw new Error("Existing rehearsal link needs review");
    return;
  }

  const secret = randomBytes(32).toString("hex");
  const invite = await db.transaction((tx) => createInvite(tx, { user: owner }, secret, {
    subjectId,
    scopes: SCOPES,
    relation: "Son",
    inviteeHint: grantee.email,
  }));
  await acceptInvite(db, { user: grantee }, secret, invite.token);
}

async function ensureDonor(db: Db, account: AuthUser) {
  const [current] = await db.select().from(donorProfiles).where(eq(donorProfiles.userId, account.id)).limit(1);
  if (current?.available && !current.withdrawnAt && current.lastDonationDate === null &&
      current.bloodGroup === rahul.bloodGroup && current.districtCode === rahul.district) return;
  const values = contracts.PutDonorRequest.parse({
    bloodGroup: rahul.bloodGroup,
    district: rahul.district,
    sexAtBirth: "male",
    lastDonationDate: null,
    available: true,
    channels: ["push"],
    quietStart: null,
    quietEnd: null,
    consent: {
      granted: true,
      purpose: "donor_listing",
      noticeVersion: contracts.DONOR_NOTICE_VERSION,
      noticeLocale: "en-IN",
    },
  });
  await db.transaction((tx) => putDonor(tx, { user: account }, values));
}

export async function seedServerRehearsal(url: string) {
  const { db, close } = createDb(url, { max: 2 });
  try {
    const owner = await ensureAccount(db, { ...ammachi, name: ammachi.displayName });
    const caregiver = await ensureAccount(db, { ...arjun, locale: "en-IN" });
    const donor = await ensureAccount(db, { ...rahul, locale: "en-IN" });
    await ensureCircle(db, owner, caregiver);
    await ensureDonor(db, donor);
  } finally {
    await close();
  }
}
