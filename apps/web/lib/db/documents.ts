import { z } from "zod";
import { isLocalDate, localDateIn } from "@/lib/plan/dates";
import { getDeviceId, newId, request, StampFields, stamp, transact } from "./idb";
import { isActive, Profile } from "./profiles";

export const DOCUMENT_TYPES = ["prescription", "lab_report", "bill", "discharge_summary", "insurance_card", "id_card", "other"] as const;
export const DocumentType = z.enum(DOCUMENT_TYPES);
export type DocumentType = z.infer<typeof DocumentType>;

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FACILITY_CHARS = 200;
export const MAX_NOTES_CHARS = 500;
export const MAX_OCR_LINES = 500;

const Fraction = z.number().min(0).max(1);

// Boxes are fractions (0..1) of the stored image, top-left origin. The id is a v4 UUID because
// transcript segment ids reuse it and the contracts `Uuid` accepts v4 only.
export const OcrLine = z.strictObject({
  id: z.uuidv4(),
  text: z.string().min(1).max(1000),
  box: z.strictObject({ x: Fraction, y: Fraction, w: Fraction, h: Fraction }),
});
export type OcrLine = z.infer<typeof OcrLine>;

export const OcrResult = z.strictObject({
  engine: z.enum(["tesseract.js", "azure-document-intelligence"]),
  engineVersion: z.string().min(1),
  processingPlace: z.enum(["device", "external"]),
  languages: z.array(z.string().min(1)),
  createdAt: z.iso.datetime(),
  lines: z.array(OcrLine).max(MAX_OCR_LINES),
});
export type OcrResult = z.infer<typeof OcrResult>;

const Dim = z.number().int().positive().nullable();

export const StoredDocument = z
  .strictObject({
    ...StampFields,
    id: z.uuid(),
    profileId: z.uuid(),
    type: DocumentType,
    docDate: z.string().refine(isLocalDate).nullable(),
    facility: z.string().max(MAX_FACILITY_CHARS).nullable(),
    notes: z.string().max(MAX_NOTES_CHARS).nullable(),
    // User-entered renewal or expiry date (insurance, scheme card). Absent on rows saved before it existed.
    validUntil: z.string().refine(isLocalDate).nullable().optional(),
    mime: z.enum(["image/jpeg", "application/pdf"]),
    byteSize: z.number().int().positive().max(MAX_FILE_BYTES),
    width: Dim,
    height: Dim,
    ocr: OcrResult.nullable(),
  })
  .refine((d) => (d.mime === "application/pdf" ? d.width === null && d.height === null : d.width !== null && d.height !== null));
export type StoredDocument = z.infer<typeof StoredDocument>;

const DocumentBlobRow = z.strictObject({
  ...StampFields,
  id: z.uuid(),
  profileId: z.uuid(),
  mime: z.enum(["image/jpeg", "application/pdf"]),
  byteSize: z.number().int().positive(),
  blob: z.instanceof(Blob),
});

export type DocumentFilter = { type?: DocumentType };

export type NewDocument = {
  type: DocumentType;
  docDate: string | null;
  facility: string | null;
  notes: string | null;
  validUntil?: string | null;
  blob: Blob;
  mime: "image/jpeg" | "application/pdf";
  width: number | null;
  height: number | null;
  id?: string;
};

export type DocumentPatch = Partial<Pick<StoredDocument, "type" | "docDate" | "facility" | "notes" | "validUntil">>;

const Patch = z.strictObject({
  type: DocumentType.optional(),
  docDate: z.string().refine(isLocalDate).nullable().optional(),
  facility: z.string().max(MAX_FACILITY_CHARS).nullable().optional(),
  notes: z.string().max(MAX_NOTES_CHARS).nullable().optional(),
  validUntil: z.string().refine(isLocalDate).nullable().optional(),
});

export class DocumentRejected extends Error {
  constructor(readonly reason: "profile" | "invalid" | "not_found" | "quota") {
    super(reason);
    this.name = "DocumentRejected";
  }
}

const isQuota = (e: unknown) => !!e && typeof e === "object" && (e as { name?: unknown }).name === "QuotaExceededError";

const STORES = ["profiles", "meta", "documents", "documentBlobs"] as const;

// The profile, only while it is the active one. Re-checked inside every transaction.
async function activeProfile(t: IDBTransaction, id: string): Promise<Profile> {
  const p = Profile.safeParse(await request(t.objectStore("profiles").get(id)));
  if (!p.success || !(await isActive(t, id))) throw new DocumentRejected("profile");
  return p.data;
}

const newest = (a: StoredDocument, b: StoredDocument) =>
  (b.docDate ?? "").localeCompare(a.docDate ?? "") || (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.id.localeCompare(b.id);

// Per-profile document wallet (SPEC F-DOC-1). File bytes live only in IndexedDB on this device.
// A document is two rows with the same id, `documents` (metadata) and `documentBlobs` (bytes),
// always written and deleted in one transaction.
export class DocumentRepository {
  constructor(
    private readonly db: IDBDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(profileId: string, filter?: DocumentFilter): Promise<StoredDocument[]> {
    const rows = await transact(this.db, [...STORES], "readonly", async (t) => {
      await activeProfile(t, profileId);
      return (await request(t.objectStore("documents").index("profileId").getAll(profileId))) as unknown[];
    });
    return rows
      .flatMap((r) => {
        const p = StoredDocument.safeParse(r);
        return p.success && p.data.profileId === profileId && (!filter?.type || p.data.type === filter.type) ? [p.data] : [];
      })
      .sort(newest);
  }

  async get(profileId: string, id: string): Promise<StoredDocument | null> {
    return transact(this.db, [...STORES], "readonly", async (t) => {
      await activeProfile(t, profileId);
      const p = StoredDocument.safeParse(await request(t.objectStore("documents").get(id)));
      return p.success && p.data.profileId === profileId ? p.data : null;
    });
  }

  async blob(profileId: string, id: string): Promise<{ blob: Blob; mime: string } | null> {
    return transact(this.db, [...STORES], "readonly", async (t) => {
      await activeProfile(t, profileId);
      const p = DocumentBlobRow.safeParse(await request(t.objectStore("documentBlobs").get(id)));
      return p.success && p.data.profileId === profileId ? { blob: p.data.blob, mime: p.data.mime } : null;
    });
  }

  // Metadata and bytes in one transaction. A quota failure on either put aborts both.
  async add(profileId: string, input: NewDocument): Promise<StoredDocument> {
    const now = this.now();
    try {
      return await transact(this.db, [...STORES], "readwrite", async (t) => {
        const profile = await activeProfile(t, profileId);
        const id = input.id ?? newId(now.getTime());
        const s = stamp(null, { now, deviceId: await getDeviceId(t) });
        const doc = StoredDocument.safeParse({
          ...s,
          id,
          profileId,
          type: input.type,
          docDate: input.docDate,
          facility: input.facility,
          notes: input.notes,
          validUntil: input.validUntil ?? null,
          mime: input.mime,
          byteSize: input.blob.size,
          width: input.width,
          height: input.height,
          ocr: null,
        });
        if (!doc.success || (doc.data.docDate && doc.data.docDate > localDateIn(now, profile.timezone))) throw new DocumentRejected("invalid");
        if (await request(t.objectStore("documents").getKey(id))) throw new DocumentRejected("invalid");
        await request(t.objectStore("documents").add(doc.data));
        await request(t.objectStore("documentBlobs").add({ ...s, id, profileId, mime: input.mime, byteSize: input.blob.size, blob: input.blob }));
        return doc.data;
      });
    } catch (e) {
      if (isQuota(e)) throw new DocumentRejected("quota");
      throw e;
    }
  }

  // Type, date, facility, notes and valid-until only. Everything else, including the OCR result, is kept.
  async update(profileId: string, id: string, patch: DocumentPatch): Promise<StoredDocument> {
    const p = Patch.safeParse(patch);
    if (!p.success) throw new DocumentRejected("invalid");
    return this.rewrite(profileId, id, (prev, tz, now) => {
      const d = p.data.docDate;
      if (d && d > localDateIn(now, tz)) throw new DocumentRejected("invalid");
      return { ...prev, ...Object.fromEntries(Object.entries(p.data).filter(([, v]) => v !== undefined)) };
    });
  }

  // Replaces `ocr` only (#166, #167). The engine and place are recorded in the result itself.
  async attachOcr(profileId: string, id: string, ocr: OcrResult): Promise<StoredDocument> {
    const o = OcrResult.safeParse(ocr);
    if (!o.success) throw new DocumentRejected("invalid");
    return this.rewrite(profileId, id, (prev) => ({ ...prev, ocr: o.data }));
  }

  async clearOcr(profileId: string, id: string): Promise<StoredDocument> {
    return this.rewrite(profileId, id, (prev) => ({ ...prev, ocr: null }));
  }

  private async rewrite(
    profileId: string,
    id: string,
    change: (prev: StoredDocument, timeZone: string, now: Date) => Record<string, unknown>,
  ): Promise<StoredDocument> {
    const now = this.now();
    try {
      return await transact(this.db, [...STORES], "readwrite", async (t) => {
        const profile = await activeProfile(t, profileId);
        const store = t.objectStore("documents");
        const prev = StoredDocument.safeParse(await request(store.get(id)));
        if (!prev.success || prev.data.profileId !== profileId) throw new DocumentRejected("not_found");
        const next = StoredDocument.safeParse({ ...change(prev.data, profile.timezone, now), ...stamp(prev.data, { now, deviceId: await getDeviceId(t) }) });
        if (!next.success) throw new DocumentRejected("invalid");
        await request(store.put(next.data));
        return next.data;
      });
    } catch (e) {
      if (isQuota(e)) throw new DocumentRejected("quota");
      throw e;
    }
  }

  // Deletes the row and the bytes together. Returns false when nothing was there to delete.
  async remove(profileId: string, id: string): Promise<boolean> {
    return transact(this.db, [...STORES], "readwrite", async (t) => {
      await activeProfile(t, profileId);
      const docs = t.objectStore("documents");
      const blobs = t.objectStore("documentBlobs");
      const d = (await request(docs.get(id))) as { profileId?: unknown } | undefined;
      const b = (await request(blobs.get(id))) as { profileId?: unknown } | undefined;
      const mine = (r: { profileId?: unknown } | undefined) => !!r && r.profileId === profileId;
      if (!mine(d) && !mine(b)) return false;
      if (mine(d)) await request(docs.delete(id));
      if (mine(b)) await request(blobs.delete(id));
      return true;
    });
  }
}
