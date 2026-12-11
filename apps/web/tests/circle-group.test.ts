import { describe, expect, it } from "vitest";
import { buildGroup, initialsOf } from "../lib/circle/group";

const NOW = new Date("2026-12-10T12:00:00.000Z");
const owner = { id: "o", displayName: "Meera Nair", relation: "Self" };
const dep = (id: string, relation: string) => ({ id, displayName: "Raghavan", relation });
const person = (id: string, relation: string | null) =>
  ({
    subjectId: id,
    displayName: "Raghavan",
    relation,
    scopes: ["view_summary"],
    summary: null,
    publishedAt: new Date(NOW.getTime() - 40 * 60 * 1000).toISOString(),
    stale: false,
    sosActive: false,
  }) as never;

describe("buildGroup", () => {
  const base = { now: NOW, locale: "en-IN" as const, youLabel: "You", youAre: (r: string) => `You are their ${r}` };

  it("orders You, dependants, then people you care for", () => {
    const g = buildGroup({ ...base, owner, dependants: [dep("d", "Father")], people: [person("p", "Uncle")] });
    expect(g.map((m) => m.kind)).toEqual(["self", "dependant", "person"]);
    expect(g[0]).toMatchObject({ name: "Meera Nair", relation: "You", profileId: "o", chip: null });
  });

  it("tells two same-named people apart by relation in the label", () => {
    const g = buildGroup({ ...base, owner: null, dependants: [dep("d", "Father")], people: [person("p", "Uncle")] });
    expect(g.map((m) => m.ariaLabel.split(". ").slice(0, 2).join(". "))).toEqual(["Raghavan. Father", "Raghavan. You are their Uncle"]);
  });

  it("keeps relation null and out of the label when none is given", () => {
    const [m] = buildGroup({ ...base, owner: null, dependants: [], people: [person("p", null)] });
    expect(m.relation).toBeNull();
    expect(m.ariaLabel).toBe("Raghavan. Updated 40 minutes ago");
    expect(m.subjectId).toBe("p");
  });

  it("is empty with no one", () => {
    expect(buildGroup({ ...base, owner: null, dependants: [], people: [] })).toEqual([]);
  });
});

describe("initialsOf", () => {
  it("takes up to two initials", () => {
    expect(initialsOf("meera nair kumar")).toBe("MN");
    expect(initialsOf("  Arjun ")).toBe("A");
  });
});
