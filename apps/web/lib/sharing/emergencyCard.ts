// Pushes the owner's emergency card to the care circle (#160). The owner's "show on card" choices are the
// only sharing choice: a field hidden on the card is never sent. Nothing here is logged or stored outside memory.
import { EmergencyCardShareable } from "@sva/contracts";
import { z } from "zod";

type Shareable = z.infer<typeof EmergencyCardShareable>;
import { listLinks } from "@/lib/account/circle";
import { ownsActiveLink } from "./owner";
import { accountFetch } from "@/lib/account/client";
import { getToken } from "@/lib/account/token";
import type { MedicationPlan } from "@/lib/db/plans";
import type { Profile } from "@/lib/db/profiles";
import type { EmergencyField } from "@/lib/emergency/card";
import type { CardShow, EmergencyCardDetails } from "@/lib/plan/visitPreparation";
import { type Session, type SessionManager, StaleSessionError } from "@/lib/session/session";
import type { SyncContext, SyncTask } from "@/lib/sharing/tasks";

export type EmergencyCardSyncResult = "synced" | "skipped" | "failed";
export type EmergencyCardSyncInput = {
  manager: SessionManager;
  session: Session;
  profile: Profile;
  medicines: MedicationPlan[];
  // The signed-in account; a caregiver's own grantee link never makes the card ours to push.
  userId: string;
};

const DEBOUNCE_MS = 1000;
const LIST_MAX = {
  allergies: 20,
  conditions: 20,
  medicines: 30,
  contacts: 4,
} as const;
const TEXT_MAX = {
  item: 120,
  name: 60,
  relation: 40,
  hospital: 120,
  notes: 280,
} as const;
const CONTACT = EmergencyCardShareable.shape.contacts.element;

// Same rule as the card screen: the name follows showName, every other field follows its show switch (absent = shown).
const shown = (card: EmergencyCardDetails, field: EmergencyField): boolean => (field === "name" ? card.showName : card.show?.[field as keyof CardShow] !== false);

// Trims, drops empties, and cuts to the contract length by code point; returns null when nothing is left.
const text = (value: string | null | undefined, max: number): string | null => {
  const t = (value ?? "").trim();
  if (!t) return null;
  return Array.from(t).slice(0, max).join("");
};

// Allergies and conditions are stored as one free-text line; commas, semicolons and new lines separate items.
const list = (value: string, max: number, cap: number): string[] =>
  value
    .split(/[,;\n]+/)
    .map((item) => text(item, max))
    .filter((item): item is string => item !== null)
    .slice(0, cap);

// Pure: builds exactly what may leave the device. Hidden fields come out as null or [].
export function shareableCard(card: EmergencyCardDetails, profile: Pick<Profile, "id" | "displayName">, medicines: MedicationPlan[]): Shareable {
  const bloodGroup = EmergencyCardShareable.shape.bloodGroup.safeParse(card.bloodGroup);
  const medicineNames = card.medicationIds.flatMap((id) => {
    const med = medicines.find((m) => m.id === id && m.profileId === profile.id);
    return med ? [med] : [];
  });
  const contacts = card.contacts.flatMap((c) => {
    const parsed = CONTACT.safeParse({
      name: text(c.name, TEXT_MAX.name),
      relationship: text(c.relation, TEXT_MAX.relation),
      phone: c.phone.trim(),
    });
    return parsed.success ? [parsed.data] : [];
  });
  return EmergencyCardShareable.parse({
    schemaVersion: "1.0",
    name: shown(card, "name") ? text(profile.displayName, TEXT_MAX.name) : null,
    birthYear: shown(card, "age") && card.birthYear !== undefined ? card.birthYear : null,
    bloodGroup: shown(card, "bloodGroup") && bloodGroup.success ? bloodGroup.data : null,
    allergies: shown(card, "allergies") ? list(card.allergies, TEXT_MAX.item, LIST_MAX.allergies) : [],
    conditions: shown(card, "conditions") ? list(card.conditions, TEXT_MAX.item, LIST_MAX.conditions) : [],
    medicines: shown(card, "medicines")
      ? medicineNames
          .map((m) => text(m.nameRaw, TEXT_MAX.item))
          .filter((n): n is string => n !== null)
          .slice(0, LIST_MAX.medicines)
      : [],
    contacts: shown(card, "contacts") ? contacts.slice(0, LIST_MAX.contacts) : [],
    preferredHospital: shown(card, "preferredHospital") ? text(card.preferredHospital, TEXT_MAX.hospital) : null,
    notes: shown(card, "notes") ? text(card.notes, TEXT_MAX.notes) : null,
  });
}

// The last payload hash per profile, in memory only: an identical card is not pushed twice in one session.
const lastHash = new Map<string, string>();

async function digestOf(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Resolves false when the signal aborts first, so a closed view never runs the request.
function pause(ms: number, signal?: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve(false);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

// Skips (no request, no error) when offline, signed out, no card saved, or the owner has no active care link.
export async function syncEmergencyCard(input: EmergencyCardSyncInput, signal?: AbortSignal): Promise<EmergencyCardSyncResult> {
  const { manager, session, profile, medicines, userId } = input;
  const card = profile.emergencyCard;
  if (!card) return "skipped";
  if (manager.current().profileId !== profile.id) return "skipped";
  if (offline()) return "skipped";
  if (!(await pause(DEBOUNCE_MS, signal))) return "skipped";
  if (!manager.isCurrent(session) || offline()) return "skipped";
  if (!(await getToken())) return "skipped";

  try {
    const payload = shareableCard(card, profile, medicines);
    const hash = await digestOf(payload);
    if (lastHash.get(profile.id) === hash) return "skipped";

    const links = await listLinks(profile.id, signal);
    if (!manager.isCurrent(session)) return "skipped";
    if (!links.ok) return "failed";
    if (!ownsActiveLink(links.value, userId)) return "skipped";

    const put = await accountFetch(`/api/v1/subjects/${encodeURIComponent(profile.id)}/emergency-card`, z.undefined(), {
      method: "PUT",
      body: payload,
      signal,
    });
    if (!manager.isCurrent(session)) return "skipped";
    if (!put.ok) return "failed";
    lastHash.set(profile.id, hash);
    return "synced";
  } catch (e) {
    if (e instanceof StaleSessionError) return "skipped";
    return "failed";
  }
}

// Foreground sync task: runs wherever the other sharing tasks run, so card saves go out on the next tick.
export const emergencyCardTask: SyncTask = async (ctx: SyncContext) => {
  if (!ctx.signedIn) return;
  const medicines = await ctx.repos.plans.listActive(ctx.profile.id);
  await syncEmergencyCard(
    {
      manager: ctx.manager,
      session: ctx.session,
      profile: ctx.profile,
      medicines,
      userId: ctx.userId,
    },
    ctx.signal,
  );
};
