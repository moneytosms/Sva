"use client";

import "@/lib/zodConfig";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "@/lib/account/useAccount";
import { revokeAll, revokeProfile } from "@/lib/consent/grants";
import type { PreparedQuestionChange } from "@/lib/consultation/questions";
import { ConsultationRepository } from "@/lib/db/consultations";
import { seedDemoSamples } from "@/lib/db/demoSeed";
import { openDb } from "@/lib/db/idb";
import { PlanRepository } from "@/lib/db/plans";
import { DoseRepository } from "@/lib/db/doses";
import { NoteRepository } from "@/lib/db/notes";
import { ObservationRepository } from "@/lib/db/observations";
import { ExportRepository } from "@/lib/db/export";
import { confirmDeletion, type DeletionPreview, DeletionRepository, type DeletionScope } from "@/lib/db/deletion";
import { BillRepository } from "@/lib/db/bills";
import { DocumentRepository } from "@/lib/db/documents";
import { InboxRepository } from "@/lib/db/inbox";
import { SymptomRepository } from "@/lib/db/symptoms";
import { CivicCardRepository } from "@/lib/db/civicCards";
import { RefillRepository } from "@/lib/db/refills";
import { SharingRepository } from "@/lib/db/sharing";
import { DEFAULT_TIMEZONE, DEMO_PROFILES, type LocaleCode, type NewProfile, ownerOf, type Profile, ProfileRepository, visibleProfiles } from "@/lib/db/profiles";
import { type Session, SessionManager } from "@/lib/session/session";
import { createT } from "@/lib/i18n/t";
import type { EmergencyCardDetails, VisitTaskChange } from "@/lib/plan/visitPreparation";

type Status = "loading" | "ready" | "unavailable";

type ProfileState = {
  status: Status;
  // Visible profiles: the device owner plus the dependants of the signed-in account (ADR 0016).
  profiles: Profile[];
  visible: Profile[];
  // The device owner's own local profile; never hidden.
  owner: Profile | null;
  active: Profile | null;
  // Names of profiles the upgrade moved to dependants; empty once dismissed.
  movedNotice: string[];
  dismissMovedNotice: () => Promise<void>;
  error: string | null;
  session: SessionManager;
  consultations: ConsultationRepository | null;
  plans: PlanRepository | null;
  doses: DoseRepository | null;
  notes: NoteRepository | null;
  observations: ObservationRepository | null;
  exporter: ExportRepository | null;
  symptoms: SymptomRepository | null;
  documents: DocumentRepository | null;
  bills: BillRepository | null;
  inbox: InboxRepository | null;
  sharing: SharingRepository | null;
  refills: RefillRepository | null;
  civicCards: CivicCardRepository | null;
  deletion: DeletionRepository | null;
  // What the last delete or reset removed, shown only in the session it finished in.
  deleted: { sid: string; text: string } | null;
  confirmDelete: (s: Session, preview: DeletionPreview, done: string) => Promise<void>;
  // Ayu's voice language; equals the screen language until the profile sets its own.
  voiceLocale: LocaleCode;
  openDemo: (locales?: { locale: LocaleCode; voiceLocale?: LocaleCode }) => Promise<boolean>;
  // Saves a local synthetic profile and makes it the active one. Rejects when it cannot be saved.
  createProfile: (input: NewProfile) => Promise<Profile>;
  // Needs a signed-in account; the new profile is marked as its dependant and becomes active.
  addDependant: (input: { displayName: string; relation: string }) => Promise<Profile>;
  renameProfile: (id: string, displayName: string) => Promise<void>;
  setProfileRelation: (id: string, relation: string) => Promise<void>;
  switchProfile: (id: string) => Promise<void>;
  setLocale: (locale: LocaleCode) => Promise<void>;
  setVoiceLocale: (locale: LocaleCode) => Promise<void>;
  changePreparedQuestions: (s: Session, change: PreparedQuestionChange) => Promise<void>;
  changeVisitTask: (s: Session, change: VisitTaskChange) => Promise<void>;
  saveEmergencyCard: (s: Session, details: EmergencyCardDetails) => Promise<void>;
};

const Ctx = createContext<ProfileState | null>(null);

// Records saved before voice language existed have no voiceLocale and use the screen language.
export const voiceLocaleFor = (p: Pick<Profile, "locale" | "voiceLocale"> | null): LocaleCode => p?.voiceLocale ?? p?.locale ?? "en-IN";

// A grant lasts only while its profile stays active, whichever path changes the profile.
export function revokeGrantsOnProfileChange(session: SessionManager): () => void {
  let previous = session.current().profileId;
  return session.subscribe((next) => {
    if (previous !== null && previous !== next.profileId) revokeProfile(previous);
    previous = next.profileId;
  });
}

// Deleting can leave the active id unchanged: the reseeded demo profile reuses a fixed id.
export function revokeDeletedGrants(scope: DeletionScope): void {
  if (scope.kind === "reset") revokeAll();
  if (scope.kind === "profile") revokeProfile(scope.profileId);
}

async function load() {
  const db = await openDb();
  const repo = new ProfileRepository(db);
  await repo.migrateOwner();
  const movedNotice = await repo.movedNotice();
  let [profiles, active] = await Promise.all([repo.list(), repo.getActive()]);
  if (profiles.length > 0 && profiles.every((p) => DEMO_PROFILES.some((d) => d.id === p.id))) {
    await seedDemoSamples(db);
    [profiles, active] = await Promise.all([repo.list(), repo.getActive()]);
  }
  return { db, repo, consultations: new ConsultationRepository(db), plans: new PlanRepository(db), doses: new DoseRepository(db), notes: new NoteRepository(db), observations: new ObservationRepository(db), exporter: new ExportRepository(db), symptoms: new SymptomRepository(db), documents: new DocumentRepository(db), bills: new BillRepository(db), inbox: new InboxRepository(db), sharing: new SharingRepository(db), refills: new RefillRepository(db), civicCards: new CivicCardRepository(db), deletion: new DeletionRepository(db), profiles, active, movedNotice };
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const [session] = useState(() => {
    const manager = new SessionManager(null);
    revokeGrantsOnProfileChange(manager);
    return manager;
  });
  const [db, setDb] = useState<IDBDatabase | null>(null);
  const [repo, setRepo] = useState<ProfileRepository | null>(null);
  const [consultations, setConsultations] = useState<ConsultationRepository | null>(null);
  const [plans, setPlans] = useState<PlanRepository | null>(null);
  const [doses, setDoses] = useState<DoseRepository | null>(null);
  const [notes, setNotes] = useState<NoteRepository | null>(null);
  const [observations, setObservations] = useState<ObservationRepository | null>(null);
  const [exporter, setExporter] = useState<ExportRepository | null>(null);
  const [symptoms, setSymptoms] = useState<SymptomRepository | null>(null);
  const [bills, setBills] = useState<BillRepository | null>(null);
  const [documents, setDocuments] = useState<DocumentRepository | null>(null);
  const [inbox, setInbox] = useState<InboxRepository | null>(null);
  const [sharing, setSharing] = useState<SharingRepository | null>(null);
  const [civicCards, setCivicCards] = useState<CivicCardRepository | null>(null);
  const [refills, setRefills] = useState<RefillRepository | null>(null);
  const [deletion, setDeletion] = useState<DeletionRepository | null>(null);
  const [deleted, setDeleted] = useState<{ sid: string; text: string } | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [allProfiles, setProfiles] = useState<Profile[]>([]);
  const [movedNotice, setMovedNotice] = useState<string[]>([]);
  const { status: accountStatus, user } = useAccount();
  const userId = user?.id ?? null;
  const visible = useMemo(() => visibleProfiles(allProfiles, userId), [allProfiles, userId]);
  const owner = useMemo(() => ownerOf(allProfiles), [allProfiles]);
  const [active, setActive] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    load().then(
      (r) => {
        if (!live) return;
        setDb(r.db);
        setRepo(r.repo);
        setConsultations(r.consultations);
        setPlans(r.plans);
        setDoses(r.doses);
        setNotes(r.notes);
        setObservations(r.observations);
        setExporter(r.exporter);
        setSymptoms(r.symptoms);
        setDocuments(r.documents);
        setBills(r.bills);
        setInbox(r.inbox);
        setSharing(r.sharing);
        setRefills(r.refills);
        setCivicCards(r.civicCards);
        setDeletion(r.deletion);
        setProfiles(r.profiles);
        setActive(r.active);
        setMovedNotice(r.movedNotice);
        session.switchTo(r.active?.id ?? null);
        setStatus("ready");
      },
      () => live && setStatus("unavailable"),
    );
    return () => {
      live = false;
    };
  }, [session]);

  // First account to sign in takes the unclaimed dependants.
  useEffect(() => {
    if (!repo || status !== "ready" || accountStatus !== "signed_in" || !userId) return;
    let live = true;
    repo.claimUnclaimed(userId).then(
      (claimed) => {
        if (!live || claimed.length === 0) return;
        setProfiles((list) => list.map((p) => claimed.find((c) => c.id === p.id) ?? p));
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [repo, status, accountStatus, userId]);

  // Signing out or switching account hides dependants. Results in flight for the old visible set
  // are dropped through the session, and an active dependant that vanished falls back to the owner.
  const visibleKey = visible.map((p) => p.id).join(",");
  const seenKey = useRef<string | null>(null);
  useEffect(() => {
    if (!repo || status !== "ready" || accountStatus === "loading") return;
    const changed = seenKey.current !== null && seenKey.current !== visibleKey;
    seenKey.current = visibleKey;
    if (!changed) return;
    const hidden = active !== null && !visible.some((p) => p.id === active.id);
    if (!hidden) {
      session.invalidate("cancel");
      return;
    }
    repo.setActive(owner?.id ?? null).then(
      (p) => {
        // A newer visible set has taken over; its own run decides.
        if (seenKey.current !== visibleKey) return;
        session.switchTo(p?.id ?? null);
        setActive(p);
      },
      () => undefined,
    );
  }, [repo, status, accountStatus, visibleKey, visible, active, owner, session]);

  const value = useMemo<ProfileState>(() => {
    const run = async (fn: (r: ProfileRepository) => Promise<void>) => {
      if (!repo) return;
      setError(null);
      try {
        await fn(repo);
      } catch {
        setError(createT(active?.locale ?? "en-IN")("settings.profile.saveFailed"));
      }
    };

    return {
      status,
      profiles: visible,
      visible,
      owner,
      active,
      movedNotice,
      dismissMovedNotice: async () => {
        if (!repo) return;
        await repo.dismissMovedNotice();
        setMovedNotice([]);
      },
      error,
      session,
      consultations,
      plans,
      doses,
      notes,
      observations,
      exporter,
      symptoms,
      documents,
      bills,
      inbox,
      sharing,
      refills,
      civicCards,
      deletion,
      deleted,
      // Cancels the profile's in-flight work, deletes through `commit` (#26), then
      // reloads profiles. After a profile delete no profile is active; after a reset
      // the first demo profile is, as after "Open sample profiles" on a fresh install.
      confirmDelete: async (s, preview, done) => {
        if (!repo || !deletion) return;
        revokeDeletedGrants(preview.scope);
        try {
          await confirmDeletion(session, s, (pid) => deletion.remove(preview, pid));
          if (preview.scope.kind === "reset" && db) await seedDemoSamples(db);
          const [list, act] = await Promise.all([repo.list(), repo.getActive()]);
          setProfiles(list);
          setActive(act);
          session.switchTo(act?.id ?? null);
          setDeleted({ sid: session.current().id, text: done });
        } catch (e) {
          // A switch during the delete may have let it commit; show the stored list either way.
          repo.list().then(setProfiles, () => undefined);
          throw e;
        }
      },
      // Resolves true only when this call activated the profile; a failed save reports through `error`.
      openDemo: async (locales) => {
        let activated = false;
        await run(async (r) => {
          let list = await r.seedDemo();
          if (db) {
            await seedDemoSamples(db);
            list = await r.list();
          }
          if (!active && list[0]) {
            // The languages chosen during onboarding are saved on the profile this activates.
            if (locales) {
              const chosen = await r.setLocales(list[0].id, locales);
              list = list.map((p) => (p.id === chosen.id ? chosen : p));
            }
            const p = await r.setActive(list[0].id);
            session.switchTo(p?.id ?? null);
            setActive(p);
            activated = true;
          } else if (active && db) {
            const p = await r.get(active.id);
            if (p) setActive(p);
          }
          setProfiles(list);
        });
        return activated;
      },
      createProfile: async (input) => {
        if (!repo) throw new Error("Profile storage is unavailable.");
        const created = await repo.create(input);
        const p = (await repo.setActive(created.id)) ?? created;
        session.switchTo(p.id);
        setProfiles((list) => [...list, p]);
        setActive(p);
        return p;
      },
      addDependant: async ({ displayName, relation }) => {
        if (!repo) throw new Error("Profile storage is unavailable.");
        if (accountStatus !== "signed_in" || !userId) throw new Error("Sign in to add a dependant.");
        const created = await repo.createDependant(
          { displayName, relation, locale: owner?.locale ?? "en-IN", timezone: owner?.timezone ?? DEFAULT_TIMEZONE },
          userId,
        );
        const p = (await repo.setActive(created.id)) ?? created;
        session.switchTo(p.id);
        setProfiles((list) => [...list, p]);
        setActive(p);
        return p;
      },
      renameProfile: (id, displayName) =>
        run(async (r) => {
          const p = await r.rename(id, displayName);
          setActive((a) => (a?.id === p.id ? p : a));
          setProfiles((ps) => ps.map((x) => (x.id === p.id ? p : x)));
        }),
      setProfileRelation: (id, relation) =>
        run(async (r) => {
          const p = await r.setRelation(id, relation);
          setActive((a) => (a?.id === p.id ? p : a));
          setProfiles((ps) => ps.map((x) => (x.id === p.id ? p : x)));
        }),
      switchProfile: (id) =>
        run(async (r) => {
          if (!visible.some((v) => v.id === id)) return;
          const p = await r.setActive(id);
          session.switchTo(p?.id ?? null);
          setActive(p);
        }),
      setLocale: (locale) =>
        run(async (r) => {
          if (!active) return;
          const p = await r.setLocale(active.id, locale);
          setActive(p);
          setProfiles((ps) => ps.map((x) => (x.id === p.id ? p : x)));
        }),
      voiceLocale: voiceLocaleFor(active),
      setVoiceLocale: (locale) =>
        run(async (r) => {
          if (!active) return;
          const p = await r.setVoiceLocale(active.id, locale);
          setActive(p);
          setProfiles((ps) => ps.map((x) => (x.id === p.id ? p : x)));
        }),
      changePreparedQuestions: async (s, change) => {
        if (!repo) throw new Error("Profile storage is unavailable.");
        const saved = await session.commit(s, (id) => repo.changePreparedQuestions(id, change));
        const mergeQuestions = (profile: Profile) => profile.id === saved.id
          ? { ...profile, preparedQuestions: saved.preparedQuestions }
          : profile;
        setActive((profile) => profile && mergeQuestions(profile));
        setProfiles((list) => list.map(mergeQuestions));
      },
      changeVisitTask: async (s, change) => {
        if (!repo) throw new Error("Profile storage is unavailable.");
        const saved = await session.commit(s, (id) => repo.changeVisitTask(id, change));
        const update = (p: Profile) => p.id === saved.id ? { ...p, visitTasks: saved.visitTasks } : p;
        setActive((p) => p && update(p));
        setProfiles((list) => list.map(update));
      },
      saveEmergencyCard: async (s, details) => {
        if (!repo) throw new Error("Profile storage is unavailable.");
        const saved = await session.commit(s, (id) => repo.saveEmergencyCard(id, details));
        const update = (p: Profile) => p.id === saved.id ? { ...p, emergencyCard: saved.emergencyCard } : p;
        setActive((p) => p && update(p));
        setProfiles((list) => list.map(update));
      },
    };
  }, [
    status,
    visible,
    owner,
    movedNotice,
    accountStatus,
    userId,
    active,
    error,
    session,
    db,
    repo,
    consultations,
    plans,
    doses,
    notes,
    observations,
    exporter,
    symptoms,
    documents,
    bills,
    inbox,
    sharing,
    refills,
    civicCards,
    deletion,
    deleted,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProfiles(): ProfileState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProfiles must be used inside ProfileProvider");
  return v;
}

// The switcher exists only for a signed-in account that manages at least one dependant (ADR 0016).
export function useCanSwitchProfiles(): boolean {
  const { visible } = useProfiles();
  const { status } = useAccount();
  return status === "signed_in" && visible.length > 1;
}

// Current session for voice/review features; re-renders on every invalidation.
export function useSession(): Session {
  const { session } = useProfiles();
  const [s, setS] = useState(() => session.current());
  useEffect(() => session.subscribe((next) => setS(next)), [session]);
  return s;
}
