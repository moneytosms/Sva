import type { CareLink } from "@/lib/account/circle";

type Link = Pick<CareLink, "status" | "subjectId" | "revokedAt"> & { scopes: readonly string[] };

export function eligible(link: Link, subjectId: string) {
  return link.subjectId === subjectId && link.status === "active" && link.revokedAt === null && link.scopes.includes("receive_sos");
}
