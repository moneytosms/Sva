import { DEFAULT_TIMEZONE, DEMO_PROFILES, type Profile, type ProfileRepository } from "../../lib/db/profiles";

// The demo seed is one profile (#239). Cross-profile isolation tests need a second person, so
// they add this fixed one next to Meera.
export const SECOND_PROFILE = {
  id: "5f0c1c55-6a1e-4c1b-9e1a-0d3e5a7b9c02",
  displayName: "Arjun",
  relation: "Son",
  locale: "en-IN",
  timezone: DEFAULT_TIMEZONE,
} as const;

export const TWO_PROFILES = [...DEMO_PROFILES, SECOND_PROFILE] as const;

// Same order and ids as the old two-profile `seedDemo`; safe to call twice.
export async function seedTwo(repo: ProfileRepository): Promise<Profile[]> {
  await repo.seedDemo();
  if (!(await repo.get(SECOND_PROFILE.id))) {
    const { id, ...input } = SECOND_PROFILE;
    await repo.create(input, id);
  }
  return repo.list();
}
