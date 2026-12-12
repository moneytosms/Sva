import { Locale } from "@sva/contracts";
import { z } from "zod";
import { PreparedQuestion, PreparedQuestions, type PreparedQuestionChange } from "../consultation/questions";
import { EmergencyCardDetails, EmergencyCardRecord, VisitTasks, type VisitTaskChange } from "../plan/visitPreparation";
import { getDeviceId, request, StampFields, stamp, transact } from "./idb";

export const PROFILE_SCHEMA_VERSION = 1;
export const DEFAULT_TIMEZONE = "Asia/Kolkata";
const ACTIVE_KEY = "activeProfileId";

const isTimezone = (tz: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return /^(UTC|[A-Za-z]+(\/[A-Za-z0-9_+-]+)+)$/.test(tz);
  } catch {
    return false;
  }
};

export const Profile = z.strictObject({
  ...StampFields,
  id: z.string().uuid(),
  displayName: z.string().trim().min(1).max(60),
  relation: z.string().trim().min(1).max(40),
  locale: Locale,
  // Optional so records saved before #117 stay valid; readers fall back to `locale`.
  voiceLocale: Locale.optional(),
  preparedQuestions: PreparedQuestions.optional(),
  visitTasks: VisitTasks.optional(),
  emergencyCard: EmergencyCardRecord.optional(),
  // Absent = the device owner's own profile (ADR 0016). Otherwise a dependant: the managing
  // account's user id, or UNCLAIMED until the first account signs in. Optional so old rows parse.
  dependantOf: z.string().min(1).max(200).optional(),
  timezone: z.string().refine(isTimezone, "unknown IANA timezone"),
  synthetic: z.literal(true),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  schemaVersion: z.literal(PROFILE_SCHEMA_VERSION),
});
export type Profile = z.infer<typeof Profile>;
export type LocaleCode = z.infer<typeof Locale>;

export const NewProfile = Profile.pick({ displayName: true, relation: true, locale: true, timezone: true });
export type NewProfile = z.infer<typeof NewProfile>;

export const UNCLAIMED = "unclaimed";
const MIGRATED_KEY = "ownerMigrated";
const MOVED_NOTICE_KEY = "movedNotice";

// Upgrade from several local profiles (ADR 0016). Only an install where no profile carries
// `dependantOf` yet qualifies: the "Self" profile (else the oldest) stays the owner and every
// other one becomes an unclaimed dependant. Pure; never deletes.
export function planOwnerMigration(profiles: readonly Profile[]): { ownerId: string | null; unclaimedIds: string[]; moved: Profile[] } {
  const sorted = [...profiles].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  if (sorted.length === 0 || sorted.some((p) => p.dependantOf !== undefined)) return { ownerId: null, unclaimedIds: [], moved: [] };
  // Older demo rows say "Self (fictional)", so match the word, not the whole string.
  const owner = sorted.find((p) => /^self\b/i.test(p.relation)) ?? sorted[0];
  const moved = sorted.filter((p) => p.id !== owner.id);
  return { ownerId: owner.id, unclaimedIds: moved.map((p) => p.id), moved };
}

export const ownerOf = (profiles: readonly Profile[]): Profile | null => profiles.find((p) => p.dependantOf === undefined) ?? null;

// The owner plus the dependants this account manages. Signed out or another account: owner only.
export const visibleProfiles = (profiles: readonly Profile[], userId: string | null): Profile[] =>
  profiles.filter((p) => p.dependantOf === undefined || (userId !== null && p.dependantOf === userId));

// Fixed ids keep the explicit demo seed idempotent across double clicks and reloads.
export const DEMO_PROFILES: readonly (NewProfile & { id: string })[] = [
  { id: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c01", displayName: "Meera", relation: "Self", locale: "ml-IN", timezone: DEFAULT_TIMEZONE },
];

export class ProfileNotFound extends Error {
  constructor() {
    super("Profile not found");
    this.name = "ProfileNotFound";
  }
}

type Meta = { key: string; value: string | null };

// Inside a write transaction that includes "meta": is `id` the active profile right now?
// A confirmation prepared before a profile switch then fails instead of writing (#26).
export async function isActive(t: IDBTransaction, id: string): Promise<boolean> {
  const m = (await request(t.objectStore("meta").get(ACTIVE_KEY))) as Meta | undefined;
  return m?.value === id;
}

// Adds the missing demo profiles inside a write transaction that includes "profiles".
// Shared by `seedDemo` and the demo reset (#28), so both give the same rows.
export async function addDemoProfiles(t: IDBTransaction, base: number): Promise<void> {
  const store = t.objectStore("profiles");
  for (const [i, d] of DEMO_PROFILES.entries()) {
    if (await request(store.get(d.id))) continue;
    const s = stamp(null, { now: new Date(base + i), deviceId: await getDeviceId(t) });
    await request(store.add(Profile.parse({ ...d, synthetic: true, ...s, schemaVersion: PROFILE_SCHEMA_VERSION })));
  }
}

export const ACTIVE_PROFILE_KEY = ACTIVE_KEY;

export class ProfileRepository {
  constructor(
    private readonly db: IDBDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(): Promise<Profile[]> {
    const rows = await transact(this.db, ["profiles"], "readonly", (t) =>
      request(t.objectStore("profiles").getAll() as IDBRequest<unknown[]>),
    );
    return rows
      .map((r) => Profile.safeParse(r))
      .flatMap((r) => (r.success ? [r.data] : []))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  }

  async get(id: string): Promise<Profile | null> {
    const row = await transact(this.db, ["profiles"], "readonly", (t) => request(t.objectStore("profiles").get(id)));
    const p = Profile.safeParse(row);
    return p.success ? p.data : null;
  }

  async create(input: NewProfile, id: string = crypto.randomUUID(), dependantOf?: string): Promise<Profile> {
    const now = this.now();
    const base = NewProfile.parse(input);
    return transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      const p = Profile.parse({ ...base, ...(dependantOf === undefined ? {} : { dependantOf }), id, synthetic: true, ...stamp(null, { now, deviceId: await getDeviceId(t) }), schemaVersion: PROFILE_SCHEMA_VERSION });
      await request(t.objectStore("profiles").add(p));
      return p;
    });
  }

  async seedDemo(): Promise<Profile[]> {
    const base = this.now().getTime();
    await transact(this.db, ["profiles", "meta"], "readwrite", (t) => addDemoProfiles(t, base));
    return this.list();
  }

  async createDependant(input: NewProfile, dependantOf: string): Promise<Profile> {
    return this.create(input, crypto.randomUUID(), dependantOf);
  }

  private async patch(id: string, change: Partial<Pick<Profile, "locale" | "voiceLocale" | "timezone" | "displayName" | "relation" | "dependantOf">>): Promise<Profile> {
    return transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      const store = t.objectStore("profiles");
      const cur = Profile.safeParse(await request(store.get(id)));
      if (!cur.success) throw new ProfileNotFound();
      const next = Profile.parse({ ...cur.data, ...change, ...stamp(cur.data, { now: this.now(), deviceId: await getDeviceId(t) }) });
      await request(store.put(next));
      return next;
    });
  }

  async setLocale(id: string, locale: LocaleCode): Promise<Profile> {
    return this.patch(id, { locale: Locale.parse(locale) });
  }

  async setVoiceLocale(id: string, voiceLocale: LocaleCode): Promise<Profile> {
    return this.patch(id, { voiceLocale: Locale.parse(voiceLocale) });
  }

  // An omitted voiceLocale leaves the stored one unchanged.
  async setLocales(id: string, locales: { locale: LocaleCode; voiceLocale?: LocaleCode }): Promise<Profile> {
    const change: Partial<Pick<Profile, "locale" | "voiceLocale">> = { locale: Locale.parse(locales.locale) };
    if (locales.voiceLocale !== undefined) change.voiceLocale = Locale.parse(locales.voiceLocale);
    return this.patch(id, change);
  }

  async rename(id: string, displayName: string): Promise<Profile> {
    return this.patch(id, { displayName: Profile.shape.displayName.parse(displayName) });
  }

  async setRelation(id: string, relation: string): Promise<Profile> {
    return this.patch(id, { relation: Profile.shape.relation.parse(relation) });
  }

  async setDependantOf(id: string, dependantOf: string): Promise<Profile> {
    return this.patch(id, { dependantOf: Profile.shape.dependantOf.unwrap().parse(dependantOf) });
  }

  // One-time upgrade step, guarded by a meta key so a reload never repeats it. The moved names
  // are kept in meta until the notice is dismissed.
  async migrateOwner(): Promise<void> {
    await transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      const meta = t.objectStore("meta");
      if (((await request(meta.get(MIGRATED_KEY))) as Meta | undefined)?.value) return;
      const store = t.objectStore("profiles");
      const rows = (await request(store.getAll() as IDBRequest<unknown[]>)).flatMap((r) => {
        const p = Profile.safeParse(r);
        return p.success ? [p.data] : [];
      });
      const plan = planOwnerMigration(rows);
      const deviceId = await getDeviceId(t);
      for (const p of plan.moved) {
        await request(store.put(Profile.parse({ ...p, dependantOf: UNCLAIMED, ...stamp(p, { now: this.now(), deviceId }) })));
      }
      if (plan.moved.length > 0) {
        await request(meta.put({ key: MOVED_NOTICE_KEY, value: JSON.stringify(plan.moved.map((p) => p.displayName)) } satisfies Meta));
      }
      await request(meta.put({ key: MIGRATED_KEY, value: "1" } satisfies Meta));
    });
  }

  async movedNotice(): Promise<string[]> {
    const m = (await transact(this.db, ["meta"], "readonly", (t) => request(t.objectStore("meta").get(MOVED_NOTICE_KEY)))) as Meta | undefined;
    const names = z.array(z.string()).safeParse(m?.value ? JSON.parse(m.value) : []);
    return names.success ? names.data : [];
  }

  async dismissMovedNotice(): Promise<void> {
    await transact(this.db, ["meta"], "readwrite", (t) => request(t.objectStore("meta").delete(MOVED_NOTICE_KEY)));
  }

  // First account to sign in takes every unclaimed dependant, in one transaction.
  async claimUnclaimed(userId: string): Promise<Profile[]> {
    const owner = Profile.shape.dependantOf.unwrap().parse(userId);
    return transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      const store = t.objectStore("profiles");
      const deviceId = await getDeviceId(t);
      const claimed: Profile[] = [];
      for (const r of (await request(store.getAll() as IDBRequest<unknown[]>))) {
        const p = Profile.safeParse(r);
        if (!p.success || p.data.dependantOf !== UNCLAIMED) continue;
        const next = Profile.parse({ ...p.data, dependantOf: owner, ...stamp(p.data, { now: this.now(), deviceId }) });
        await request(store.put(next));
        claimed.push(next);
      }
      return claimed;
    });
  }

  async setTimezone(id: string, timezone: string): Promise<Profile> {
    return this.patch(id, { timezone });
  }

  async changePreparedQuestions(id: string, change: PreparedQuestionChange): Promise<Profile> {
    return transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      if (!(await isActive(t, id))) throw new Error("Profile is no longer active.");
      const store = t.objectStore("profiles");
      const current = Profile.safeParse(await request(store.get(id)));
      if (!current.success) throw new ProfileNotFound();
      const previous = current.data.preparedQuestions ?? [];
      let preparedQuestions: PreparedQuestion[];
      if (change.kind === "add") {
        const question = PreparedQuestion.parse(change.question);
        if (previous.some((entry) => entry.id === question.id)) return current.data;
        preparedQuestions = [...previous, question];
      } else {
        preparedQuestions = previous.filter((entry) => entry.id !== change.id);
      }
      const next = Profile.parse({ ...current.data, preparedQuestions, ...stamp(current.data, { now: this.now(), deviceId: await getDeviceId(t) }) });
      await request(store.put(next));
      return next;
    });
  }

  // Active id and existence check share one transaction so a deleted profile cannot become active.
  async setActive(id: string | null): Promise<Profile | null> {
    return transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      let p: Profile | null = null;
      if (id !== null) {
        const r = Profile.safeParse(await request(t.objectStore("profiles").get(id)));
        if (!r.success) throw new ProfileNotFound();
        p = r.data;
      }
      await request(t.objectStore("meta").put({ key: ACTIVE_KEY, value: id } satisfies Meta));
      return p;
    });
  }

  async getActive(): Promise<Profile | null> {
    return transact(this.db, ["profiles", "meta"], "readonly", async (t) => {
      const m = (await request(t.objectStore("meta").get(ACTIVE_KEY))) as Meta | undefined;
      if (!m?.value) return null;
      const r = Profile.safeParse(await request(t.objectStore("profiles").get(m.value)));
      return r.success ? r.data : null;
    });
  }
  private updateActive(id: string, change: (profile: Profile) => Partial<Pick<Profile, "visitTasks" | "emergencyCard">>): Promise<Profile> {
    return transact(this.db, ["profiles", "meta"], "readwrite", async (t) => {
      if (!(await isActive(t, id))) throw new ProfileNotFound();
      const store = t.objectStore("profiles");
      const profile = Profile.parse(await request(store.get(id)));
      const next = Profile.parse({ ...profile, ...change(profile), ...stamp(profile, { now: this.now(), deviceId: await getDeviceId(t) }) });
      await request(store.put(next));
      return next;
    });
  }

  changeVisitTask(id: string, change: VisitTaskChange): Promise<Profile> {
    if (change.kind === "attachReport") {
      return transact(this.db, ["profiles", "meta", "documents", "documentBlobs"], "readwrite", async (t) => {
        if (!(await isActive(t, id))) throw new ProfileNotFound();
        const store = t.objectStore("profiles");
        const profile = Profile.parse(await request(store.get(id)));
        const tasks = profile.visitTasks ?? [];
        const task = tasks.find((item) => item.id === change.id);
        if (!task || task.text !== change.expected.text || task.dueDate !== change.expected.dueDate) {
          throw new Error("Visit task changed before confirmation.");
        }
        const report = z.object({ profileId: z.literal(id), type: z.literal("lab_report") })
          .safeParse(await request(t.objectStore("documents").get(change.reportId)));
        const file = z.object({ profileId: z.literal(id), blob: z.instanceof(Blob) })
          .safeParse(await request(t.objectStore("documentBlobs").get(change.reportId)));
        if (!report.success || !file.success) throw new Error("Report is unavailable.");
        if (task.completed && task.reportDocumentId === change.reportId) return profile;
        if (task.completed) throw new Error("Visit task is already complete.");
        const next = Profile.parse({
          ...profile,
          visitTasks: tasks.map((item) => item.id === task.id
            ? { ...item, reportDocumentId: change.reportId, completed: true }
            : item),
          ...stamp(profile, { now: this.now(), deviceId: await getDeviceId(t) }),
        });
        await request(store.put(next));
        return next;
      });
    }
    return this.updateActive(id, (profile) => {
      const tasks = profile.visitTasks ?? [];
      if (change.kind === "add") {
        const { task } = change;
        const alreadySaved = tasks.some((previous) => previous.id === task.id || (
          task.source && previous.source?.consultationId === task.source.consultationId && previous.text === task.text
        ));
        return { visitTasks: alreadySaved ? tasks : [...tasks, task] };
      }
      if (change.kind === "remove") return { visitTasks: tasks.filter((task) => task.id !== change.id) };
      if (change.expected) {
        const current = tasks.find(({ id }) => id === change.id);
        if (!current || current.text !== change.expected.text || current.dueDate !== change.expected.dueDate) {
          throw new Error("Visit task changed before confirmation.");
        }
      }
      return { visitTasks: tasks.map((task) => task.id === change.id ? { ...task, completed: change.completed } : task) };
    });
  }

  saveEmergencyCard(id: string, input: EmergencyCardDetails): Promise<Profile> {
    return this.updateActive(id, () => ({
      emergencyCard: { ...EmergencyCardDetails.parse(input), reviewedAt: this.now().toISOString() },
    }));
  }
}
