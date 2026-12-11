import { ConsultationRepository } from "@/lib/db/consultations";
import { DocumentRepository, type NewDocument } from "@/lib/db/documents";
import { DoseRepository } from "@/lib/db/doses";
import { openDb } from "@/lib/db/idb";
import { ObservationRepository } from "@/lib/db/observations";
import { PlanRepository, planIdFor } from "@/lib/db/plans";
import { ProfileRepository, ownerOf } from "@/lib/db/profiles";
import { SymptomRepository } from "@/lib/db/symptoms";
import { localDateIn } from "@/lib/plan/dates";
import { todaysOccurrences } from "@/lib/plan/occurrences";
import { EMPTY_EMERGENCY_CARD } from "@/lib/plan/visitPreparation";
import { reasonOf, StaleSessionError, type Session, type SessionManager } from "@/lib/session/session";
import { seedCarePlan, seedReading, seedSymptom } from "./clinical-fixture";
import { showcase } from "./data";
import { isShowcaseEnabled } from "./flag";
import { prescriptionImage } from "./prescription";

const { ammachi, priya } = showcase.profiles;
const timeZone = showcase.timeZone;

type Image = Pick<NewDocument, "blob" | "mime" | "width" | "height">;
export type ShowcaseDeps = {
  session: SessionManager;
  profiles: ProfileRepository;
  consultations: ConsultationRepository;
  plans: PlanRepository;
  doses: DoseRepository;
  observations: ObservationRepository;
  symptoms: SymptomRepository;
  documents: DocumentRepository;
  account: { id: string; email: string };
  prescription: () => Image;
  signal?: AbortSignal;
};

export type ActiveSeed = {
  id: string;
  deps: ShowcaseDeps;
  read: <T>(operation: Promise<T>) => Promise<T>;
  commit: <T>(operation: (profileId: string) => Promise<T>) => Promise<T>;
};

export function showcaseRepositories(db: IDBDatabase, now: Date) {
  const clock = () => now;
  return {
    profiles: new ProfileRepository(db, clock),
    consultations: new ConsultationRepository(db, clock),
    plans: new PlanRepository(db, clock),
    doses: new DoseRepository(db),
    observations: new ObservationRepository(db),
    symptoms: new SymptomRepository(db),
    documents: new DocumentRepository(db, clock),
  };
}

async function createProfiles(deps: ShowcaseDeps, expected: Session) {
  const { profiles, session, account } = deps;
  const present = await session.guard(expected, profiles.list());
  const owner = ownerOf(present);
  const profilesToCreate = [
    { fixture: ammachi, dependantOf: owner && owner.id !== ammachi.id ? account.id : undefined },
    { fixture: priya, dependantOf: account.id },
  ];
  for (const { fixture, dependantOf } of profilesToCreate) {
    const known = present.find(({ id }) => id === fixture.id);
    if (known) {
      if (known.dependantOf !== dependantOf || known.timezone !== timeZone) throw new Error("Showcase profile conflict");
      continue;
    }
    deps.signal?.throwIfAborted();
    if (!session.isCurrent(expected)) throw new StaleSessionError(reasonOf(expected.signal));
    const { id, displayName, relation, locale } = fixture;
    await session.guard(expected, profiles.create({ displayName, relation, locale, timezone: timeZone }, id, dependantOf));
  }
}

async function activate(deps: ShowcaseDeps, expected: Session, id: string | null): Promise<Session> {
  const { profiles, session } = deps;
  if (!session.isCurrent(expected)) throw new StaleSessionError(reasonOf(expected.signal));
  const before = await session.guard(expected, profiles.getActive());
  if ((before?.id ?? null) !== expected.profileId) throw new StaleSessionError("profile_switch");
  await session.guard(expected, profiles.setActive(id));
  return session.switchTo(id);
}

function activeSeed(deps: ShowcaseDeps, expected: Session, id: string): ActiveSeed {
  if (id !== expected.profileId) throw new StaleSessionError("profile_switch");
  return {
    id,
    deps,
    read: async (work) => {
      const value = await deps.session.guard(expected, work);
      deps.signal?.throwIfAborted();
      return value;
    },
    commit: (work) => deps.session.commit(expected, (pid) => {
      deps.signal?.throwIfAborted();
      return work(pid);
    }),
  };
}

async function seedDay(seed: ActiveSeed, now: Date) {
  const { plans, doses } = seed.deps;
  const [active, reports, preferences] = await seed.read(Promise.all([
    plans.listActive(seed.id),
    doses.reports(seed.id),
    doses.reminderPrefs(seed.id),
  ]));
  const reportedIds = new Set(reports.map(({ id }) => id));
  // Only the original fixture plans can be reported automatically here. An edited,
  // stopped or newly added plan follows the same manual path as any other plan.
  const earlyPlans = new Set(ammachi.prescription
    .filter(({ meal }) => meal !== "dinner")
    .map(({ id }) => planIdFor(id, 1)));
  for (const occurrence of todaysOccurrences(active, reports, preferences, now, timeZone)) {
    if (!earlyPlans.has(occurrence.planId) || reportedIds.has(occurrence.id)) continue;
    await seed.commit((activeProfileId) => doses.report({
      activeProfileId, occurrenceId: occurrence.id, status: "taken", now,
    }));
  }
}

async function seedWallet(seed: ActiveSeed, now: Date) {
  const { documents, profiles, prescription } = seed.deps;
  const id = ammachi.documentId;
  if (!await seed.read(documents.get(seed.id, id))) {
    const image = prescription();
    await seed.commit((pid) => documents.add(pid, {
      ...image,
      id,
      type: "prescription",
      docDate: localDateIn(now, timeZone),
      facility: showcase.clinic,
      notes: null,
    }));
  }
  if (!(await seed.read(profiles.get(seed.id)))?.emergencyCard) {
    await seed.commit((pid) => profiles.saveEmergencyCard(pid, {
      ...EMPTY_EMERGENCY_CARD,
      bloodGroup: ammachi.bloodGroup,
      allergies: ammachi.allergies,
      conditions: ammachi.conditions,
      contacts: [{ name: showcase.accounts.arjun.name, relation: "Son", phone: showcase.accounts.arjun.phone }],
      preferredHospital: showcase.clinic,
      cardLocale: ammachi.locale,
      medicationIds: [planIdFor(ammachi.prescription[0].id, 1)],
    }));
  }
}

const inProgress = new WeakSet<SessionManager>();

export async function seedShowcaseProfiles(
  deps: ShowcaseDeps,
  now: Date,
  initial = deps.session.current(),
): Promise<{ profileIds: string[]; summary: "showcase.ready" }> {
  if (!isShowcaseEnabled() || deps.account.email !== ammachi.email || !deps.account.id) throw new Error("Showcase is disabled");
  if (!deps.session.isCurrent(initial)) throw new StaleSessionError(reasonOf(initial.signal));
  if (inProgress.has(deps.session)) throw new Error("Showcase is already loading");
  inProgress.add(deps.session);
  let expected = initial;
  try {
    await createProfiles(deps, expected);
    deps.signal?.throwIfAborted();
    expected = await activate(deps, expected, ammachi.id);
    const primary = activeSeed(deps, expected, ammachi.id);
    await seedCarePlan(primary, ammachi, now);
    await seedDay(primary, now);
    await seedReading(primary, now);
    await seedWallet(primary, now);
    deps.signal?.throwIfAborted();

    expected = await activate(deps, expected, priya.id);
    const secondary = activeSeed(deps, expected, priya.id);
    await seedCarePlan(secondary, priya, now);
    await seedSymptom(secondary, now);
    deps.signal?.throwIfAborted();

    await activate(deps, expected, ammachi.id);
    return { profileIds: [ammachi.id, priya.id], summary: "showcase.ready" };
  } catch (error) {
    // Keep completed fixture rows for a retry. If another session took over it owns the selection.
    if (deps.session.isCurrent(expected) && expected.profileId !== initial.profileId) {
      await activate(deps, expected, initial.profileId).catch(() => undefined);
    }
    throw error;
  } finally {
    inProgress.delete(deps.session);
  }
}

export async function loadShowcaseOnDevice(
  account: ShowcaseDeps["account"],
  session: SessionManager,
  initial: Session,
  signal: AbortSignal,
) {
  const load = async () => {
    signal.throwIfAborted();
    if (!session.isCurrent(initial)) throw new StaleSessionError(reasonOf(initial.signal));
    const now = new Date();
    const db = await openDb();
    try {
      return await seedShowcaseProfiles({
        ...showcaseRepositories(db, now),
        account,
        session,
        prescription: prescriptionImage,
        signal,
      }, now, initial);
    } finally {
      db.close();
    }
  };
  // An exclusive browser lock prevents two Settings tabs from interleaving creation.
  return typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request("sva-showcase-seed", { signal }, load)
    : load();
}
