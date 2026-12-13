import { createT } from "@/lib/i18n/t";
import type { StoredDocument } from "@/lib/db/documents";

type Document = Pick<StoredDocument, "id" | "type" | "docDate" | "facility" | "notes" | "ocr">;
type Context = {
  profileId: string;
  locale: "en" | "hi" | "ml";
  repos: { documents: { list(profileId: string): Promise<Document[]>; get(profileId: string, id: string): Promise<Document | null> } | null };
  guard<T>(work: Promise<T>): Promise<T>;
};

export async function listDocuments(_args: Record<string, unknown>, ctx: Context) {
  if (!ctx.repos.documents) return { forModel: { status: "unavailable" }, say: createT(ctx.locale)("agentExtra.unavailable") };
  const docs = await ctx.guard(ctx.repos.documents.list(ctx.profileId));
  const items = docs.map(({ id, type, docDate, facility }) => ({ id, type, docDate, facility }));
  return { forModel: { documents: items.map(({ id, type }) => ({ id, type })) }, card: { kind: "documents", items }, say: createT(ctx.locale)(items.length ? "agentExtra.documents" : "agentExtra.empty") };
}

export async function readDocument(args: Record<string, unknown>, ctx: Context) {
  if (typeof args.documentId !== "string") return { forModel: { status: "invalid" } };
  if (!ctx.repos.documents) return { forModel: { status: "unavailable" }, say: createT(ctx.locale)("agentExtra.unavailable") };
  const doc = await ctx.guard(ctx.repos.documents.get(ctx.profileId, args.documentId));
  if (!doc) return { forModel: { status: "not_found" } };
  return {
    forModel: { status: "shown_on_screen", title: doc.type },
    say: createT(ctx.locale)("agentExtra.document"),
    card: { kind: "document", type: doc.type, date: doc.docDate, facility: doc.facility, notes: doc.notes, lines: doc.ocr?.lines.map((line) => line.text) ?? [] },
  };
}
