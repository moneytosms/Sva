import type { ZodType } from "zod";
import { ConsultationDraft, RetentionConsent, StoredRevision } from "@/lib/consultation/model";
import { localDateIn } from "@/lib/plan/dates";
import { StoredCivicCard } from "./civicCards";
import { StoredBill } from "./bills";
import { StoredDocument } from "./documents";
import { VisitRecording } from "./visitAudio";
import { FollowUp, MeasurementTask, MedicationPlan } from "./plans";
import { InboxItem } from "./inbox";
import { Observation } from "./observations";
import { Profile, ProfileNotFound } from "./profiles";
import { request, type StoreName, transact } from "./idb";
import { RefillRecord } from "./refills";
import { SharingRecord } from "./sharing";
import { StoredSnooze } from "./snoozes";
import { StoredSymptom } from "./symptoms";

// Every profile-scoped store that goes into an export. "profileId" stores are read
// through their profileId index; "consultation" stores are read through the
// profile's own consultations. New record stores must be added here, or they will
// be missing from exports.
export const EXPORT_STORES = [
  { store: "consultations", via: "profileId", schema: ConsultationDraft },
  { store: "transcriptRevisions", via: "consultation", schema: StoredRevision },
  { store: "consents", via: "consultation", schema: RetentionConsent },
  { store: "candidates", via: "profileId", schema: null },
  { store: "medicationPlans", via: "profileId", schema: MedicationPlan },
  { store: "followUps", via: "profileId", schema: FollowUp },
  { store: "measurementTasks", via: "profileId", schema: MeasurementTask },
  { store: "doseReports", via: "profileId", schema: null },
  { store: "reminderPrefs", via: "profileId", schema: null },
  { store: "snoozes", via: "profileId", schema: StoredSnooze },
  { store: "observations", via: "profileId", schema: Observation },
  { store: "symptoms", via: "profileId", schema: StoredSymptom },
  { store: "bills", via: "profileId", schema: StoredBill },
  { store: "documents", via: "profileId", schema: StoredDocument },
  // Counted, never serialised: the files stay on the device and are downloaded one by one from the wallet.
  { store: "documentBlobs", via: "profileId", schema: null, countOnly: true },
  { store: "inbox", via: "profileId", schema: InboxItem },
  { store: "sharing", via: "profileId", schema: SharingRecord },
  { store: "refills", via: "profileId", schema: RefillRecord },
  { store: "civicCards", via: "profileId", schema: StoredCivicCard },
  { store: "visitRecordings", via: "profileId", schema: VisitRecording },
  // Counted, never serialised: recorded audio stays on the device.
  { store: "visitAudioChunks", via: "profileId", schema: null, countOnly: true },
] as const satisfies readonly { store: StoreName; via: "profileId" | "consultation"; schema: ZodType | null; countOnly?: true }[];

export type ExportStore = (typeof EXPORT_STORES)[number]["store"];

export type ProfileExport = {
  format: "sva-profile-export";
  version: 1;
  generatedAt: string;
  synthetic: true;
  notice: string;
  profile: Profile;
  records: Record<ExportStore, unknown[]>;
  counts: Record<ExportStore, number>;
};

export const EXPORT_NOTICE = "Not medical records.";

// Only valid rows owned by this profile. Rows without a schema still must carry this profileId.
const keep = (rows: unknown[], schema: ZodType | null, profileId: string): unknown[] =>
  rows.flatMap((r) => {
    const p = schema ? schema.safeParse(r) : { success: true as const, data: r };
    if (!p.success) return [];
    const row = p.data as { profileId?: unknown } | null;
    return row && typeof row === "object" && row.profileId === profileId ? [p.data] : [];
  });

// Reads one profile's retained records in one readonly transaction. Session-only
// drafts live in memory and raw audio is never stored, so neither can appear here.
export async function buildExport(db: IDBDatabase, profileId: string, now: Date): Promise<ProfileExport> {
  const stores: StoreName[] = ["profiles", ...EXPORT_STORES.map((s) => s.store)];
  return transact(db, stores, "readonly", async (t) => {
    const p = Profile.safeParse(await request(t.objectStore("profiles").get(profileId)));
    if (!p.success) throw new ProfileNotFound();
    const records = {} as Record<ExportStore, unknown[]>;
    const counts = {} as Record<ExportStore, number>;
    for (const s of EXPORT_STORES.filter((x) => x.via === "profileId")) {
      const index = t.objectStore(s.store).index("profileId");
      if ("countOnly" in s) {
        records[s.store] = [];
        counts[s.store] = (await request(index.getAllKeys(profileId))).length;
        continue;
      }
      records[s.store] = keep((await request(index.getAll(profileId))) as unknown[], s.schema, profileId);
      counts[s.store] = records[s.store].length;
    }
    const ids = (records.consultations as ConsultationDraft[]).map((c) => c.id);
    for (const s of EXPORT_STORES.filter((x) => x.via === "consultation")) {
      const rows: unknown[] = [];
      for (const id of ids) rows.push(...((await request(t.objectStore(s.store).index("consultationId").getAll(id))) as unknown[]));
      records[s.store] = keep(rows, s.schema, profileId);
      counts[s.store] = records[s.store].length;
    }
    return {
      format: "sva-profile-export",
      version: 1,
      generatedAt: now.toISOString(),
      synthetic: true,
      notice: EXPORT_NOTICE,
      profile: p.data,
      records,
      counts,
    };
  });
}

// "sva-Meera-2026-11-30.json", dated in the profile's time zone. Characters that
// are unsafe in file names become "-".
export const exportFileName = (profile: Profile, now: Date) =>
  `sva-${profile.displayName.replace(/[\\/:*?"<>|\s]+/g, "-")}-${localDateIn(now, profile.timezone)}.json`;

export class ExportRepository {
  constructor(
    private readonly db: IDBDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  build(profileId: string): Promise<ProfileExport> {
    return buildExport(this.db, profileId, this.now());
  }
}
