import type { CirclePerson } from "@sva/contracts";
import type { z } from "zod";
import type { LocaleCode } from "@/lib/i18n/types";
import { type PillChip, pillModel } from "./pill";

type Person = z.infer<typeof CirclePerson>;
type LocalProfile = { id: string; displayName: string; relation: string };

export type GroupMember = {
  key: string;
  kind: "self" | "dependant" | "person";
  name: string;
  // Free text from the owner or a profile; shown as typed, never translated.
  relation: string | null;
  // Local profile to switch to (self, dependant) or server subject to open (person).
  profileId: string | null;
  subjectId: string | null;
  chip: PillChip | null;
  ariaLabel: string;
};

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0])
    .join("")
    .toUpperCase();
}

const label = (parts: Array<string | null>) => parts.filter((p): p is string => p !== null).join(". ");

// Pure: "You", then the dependants this account manages, then the people it cares for.
// Dependants carry no status because their records stay on this device.
export function buildGroup(input: {
  owner: LocalProfile | null;
  dependants: readonly LocalProfile[];
  people: readonly Person[];
  now: Date;
  locale: LocaleCode;
  youLabel: string;
  // A care link's relation names the reader ("Son", "Nurse"), not the person on the tile.
  youAre: (relation: string) => string;
}): GroupMember[] {
  const members: GroupMember[] = [];
  if (input.owner) {
    const o = input.owner;
    members.push({
      key: `self:${o.id}`,
      kind: "self",
      name: o.displayName,
      relation: input.youLabel,
      profileId: o.id,
      subjectId: null,
      chip: null,
      ariaLabel: label([o.displayName, input.youLabel]),
    });
  }
  for (const d of input.dependants) {
    members.push({
      key: `dependant:${d.id}`,
      kind: "dependant",
      name: d.displayName,
      relation: d.relation,
      profileId: d.id,
      subjectId: null,
      chip: null,
      ariaLabel: label([d.displayName, d.relation]),
    });
  }
  for (const person of input.people) {
    const relation = person.relation ? input.youAre(person.relation) : null;
    const m = pillModel({ ...person, relation }, input.now, input.locale);
    members.push({
      key: `person:${person.subjectId}`,
      kind: "person",
      name: m.title,
      relation: m.relation,
      profileId: null,
      subjectId: person.subjectId,
      chip: m.chip,
      ariaLabel: m.ariaLabel,
    });
  }
  return members;
}
