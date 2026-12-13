import type { CareLink } from "@/lib/account/circle";

// An owner sees every link on the profile; anyone else sees only links granted to them. So an
// active link granted to someone other than this account is what makes the profile ours to push.
// A caregiver's device can hold a profile with the same id as one it looks after (two phones that
// both opened the sample data); its own grantee link must never trigger an owner-only write.
export function ownsActiveLink(links: readonly Pick<CareLink, "status" | "granteeUserId">[], userId: string): boolean {
  return links.some((l) => l.status === "active" && l.granteeUserId !== userId);
}
