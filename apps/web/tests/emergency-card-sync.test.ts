import { CARE_SCOPES, EmergencyCardShareable } from "@sva/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { MedicationPlan } from "@/lib/db/plans";
import type { Profile } from "@/lib/db/profiles";
import { EMERGENCY_FIELDS, type EmergencyField } from "@/lib/emergency/card";
import type { EmergencyCardDetails } from "@/lib/plan/visitPreparation";
import { shareableCard, syncEmergencyCard } from "@/lib/sharing/emergencyCard";
import { SessionManager } from "@/lib/session/session";

const token = vi.hoisted(() => ({ value: "tok-test" as string | null }));
vi.mock("@/lib/account/token", () => ({
  getToken: async () => token.value,
  clearToken: async () => {},
}));

const LINK_ID = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c02";
const GRANTEE = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c03";
const OWNER = "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c0a";
let counter = 0;
const nextId = () => `5f0c1c55-6a1e-4c1b-9e1a-${String(++counter).padStart(12, "0")}`;

const CARD: EmergencyCardDetails = {
  showName: true,
  birthYear: 1950,
  bloodGroup: "O+",
  allergies: "Penicillin, Dust",
  conditions: "Asthma; Diabetes",
  contacts: [{ name: "Ravi", phone: "+919000012345", relation: "Son" }],
  preferredHospital: "City Hospital",
  notes: "Keep this private note",
  medicationIds: ["m1", "m2"],
  show: {},
} as unknown as EmergencyCardDetails;

const MEDS = [
  { id: "m1", profileId: "p", nameRaw: "Metformin" },
  { id: "m2", profileId: "p", nameRaw: "Amlodipine" },
  { id: "m3", profileId: "p", nameRaw: "Unlisted Secret" },
] as unknown as MedicationPlan[];

const profileWith = (card: EmergencyCardDetails | undefined): Profile => {
  const id = nextId();
  return {
    id,
    displayName: "Meera",
    emergencyCard: card ? { ...card, reviewedAt: "2026-12-01T00:00:00Z" } : undefined,
  } as unknown as Profile;
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const link = (subjectId: string, status: "active" | "revoked") => ({
  id: LINK_ID,
  subjectId,
  subjectDisplayName: "Meera",
  granteeUserId: GRANTEE,
  granteeName: null,
  scopes: [CARE_SCOPES[0]],
  status,
  createdAt: "2026-12-01T00:00:00Z",
  revokedAt: status === "revoked" ? "2026-12-05T00:00:00Z" : null,
});

// Fake fetch: the links route answers with the given status; the PUT is answered with 204.
const route = (linkStatus: "active" | "revoked" | null) => {
  const f = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async (url) => {
    if (String(url).endsWith("/links"))
      return linkStatus
        ? json(200, {
            links: [link(profileIdFromUrl(String(url)), linkStatus)],
          })
        : json(200, { links: [] });
    return new Response(null, { status: 204 });
  });
  vi.stubGlobal("fetch", f);
  return f;
};
const profileIdFromUrl = (url: string) => url.split("/subjects/")[1].split("/")[0];
const puts = (f: ReturnType<typeof route>) => f.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT");

// Runs the debounced sync to completion under fake timers.
async function run(profile: Profile, opts: { session?: SessionManager; userId?: string } = {}) {
  const manager = opts.session ?? new SessionManager(profile.id);
  const p = syncEmergencyCard({
    manager,
    session: manager.current(),
    profile,
    medicines: MEDS,
    userId: opts.userId ?? OWNER,
  });
  await vi.advanceTimersByTimeAsync(1000);
  return p;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  token.value = "tok-test";
});

describe("shareableCard", () => {
  it("never carries a hidden field, for every subset of visible fields", () => {
    const n = EMERGENCY_FIELDS.length;
    for (let mask = 0; mask < 1 << n; mask++) {
      const visible = new Set<EmergencyField>(EMERGENCY_FIELDS.filter((_, i) => mask & (1 << i)));
      const show = Object.fromEntries(EMERGENCY_FIELDS.filter((f) => f !== "name").map((f) => [f, visible.has(f)]));
      const card = {
        ...CARD,
        showName: visible.has("name"),
        show,
      } as EmergencyCardDetails;
      const out = shareableCard(card, { id: "p", displayName: "Meera" }, MEDS);
      EmergencyCardShareable.parse(out);
      const hidden = (f: EmergencyField) => !visible.has(f);
      if (hidden("name")) expect(out.name).toBeNull();
      if (hidden("age")) expect(out.birthYear).toBeNull();
      if (hidden("bloodGroup")) expect(out.bloodGroup).toBeNull();
      if (hidden("allergies")) expect(out.allergies).toEqual([]);
      if (hidden("conditions")) expect(out.conditions).toEqual([]);
      if (hidden("contacts")) expect(out.contacts).toEqual([]);
      if (hidden("preferredHospital")) expect(out.preferredHospital).toBeNull();
      if (hidden("notes")) expect(out.notes).toBeNull();
      if (hidden("medicines")) expect(out.medicines).toEqual([]);
      const text = JSON.stringify(out);
      if (hidden("allergies")) expect(text).not.toContain("Penicillin");
      if (hidden("conditions")) expect(text).not.toContain("Asthma");
      if (hidden("contacts")) expect(text).not.toContain("Ravi");
      if (hidden("notes")) expect(text).not.toContain("private note");
      if (hidden("preferredHospital")) expect(text).not.toContain("City Hospital");
      if (hidden("medicines")) expect(text).not.toContain("Metformin");
    }
  });
  it("sends only medicines listed in medicationIds", () => {
    const out = shareableCard(CARD, { id: "p", displayName: "Meera" }, MEDS);
    expect(out.medicines).toEqual(["Metformin", "Amlodipine"]);
    expect(JSON.stringify(out)).not.toContain("Unlisted Secret");
  });
  it("a medicine owned by another profile is never sent", () => {
    const other = [{ id: "m1", profileId: "someone-else", nameRaw: "Other" }] as unknown as MedicationPlan[];
    expect(shareableCard(CARD, { id: "p", displayName: "Meera" }, other).medicines).toEqual([]);
  });
  it("drops a contact whose phone is not an Indian mobile and keeps the relation as relationship", () => {
    const card = {
      ...CARD,
      contacts: [
        { name: "Bad", phone: "12345", relation: "" },
        { name: "Ravi", phone: "+919000012345", relation: "Son" },
      ],
    } as EmergencyCardDetails;
    expect(shareableCard(card, { id: "p", displayName: "Meera" }, MEDS).contacts).toEqual([{ name: "Ravi", relationship: "Son", phone: "+919000012345" }]);
  });
  it("rejects an unknown key in the strict contract", () => {
    const out = shareableCard(CARD, { id: "p", displayName: "Meera" }, MEDS);
    expect(() => EmergencyCardShareable.parse({ ...out, extra: 1 })).toThrow();
  });
});

describe("syncEmergencyCard", () => {
  it("sends one PUT for an identical payload and skips the second", async () => {
    vi.useFakeTimers();
    const profile = profileWith(CARD);
    const f = route("active");
    expect(await run(profile)).toBe("synced");
    expect(await run(profile)).toBe("skipped");
    expect(puts(f)).toHaveLength(1);
    const [url] = puts(f)[0] as unknown as [string];
    expect(url.endsWith(`/api/v1/subjects/${profile.id}/emergency-card`)).toBe(true);
  });
  it("sends nothing when the only active link is granted to this account", async () => {
    vi.useFakeTimers();
    const f = route("active");
    expect(await run(profileWith(CARD), { userId: GRANTEE })).toBe("skipped");
    expect(puts(f)).toHaveLength(0);
  });
  it("offline sends nothing", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { onLine: false });
    const f = route("active");
    expect(await run(profileWith(CARD))).toBe("skipped");
    expect(f).not.toHaveBeenCalled();
  });
  it("no token skips without any request", async () => {
    vi.useFakeTimers();
    token.value = null;
    const f = route("active");
    expect(await run(profileWith(CARD))).toBe("skipped");
    expect(f).not.toHaveBeenCalled();
  });
  it("no active care link skips without a PUT", async () => {
    vi.useFakeTimers();
    const f = route("revoked");
    expect(await run(profileWith(CARD))).toBe("skipped");
    expect(puts(f)).toHaveLength(0);
  });
  it("no saved card skips without a request", async () => {
    vi.useFakeTimers();
    const f = route("active");
    expect(await run(profileWith(undefined))).toBe("skipped");
    expect(f).not.toHaveBeenCalled();
  });
});
