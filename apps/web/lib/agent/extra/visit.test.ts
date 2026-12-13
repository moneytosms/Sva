import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { ExportRepository } from "@/lib/db/export";
import { openDb } from "@/lib/db/idb";
import { ProfileRepository } from "@/lib/db/profiles";
import { prepareVisit } from "./visit";

it("builds the visit summary and questions for the active profile", async () => {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await profiles.seedDemo();
  const [profile] = await profiles.list();
  await profiles.setActive(profile.id);
  const result = await prepareVisit({}, { profileId: profile.id, locale: "en", timeZone: profile.timezone, repos: { exporter: new ExportRepository(db) }, guard: async <T>(work: Promise<T>) => work });
  expect(result.forModel).toEqual({ status: "shown_on_screen", questions: 0 });
  expect(result.card).toMatchObject({ kind: "visit", questions: [], summary: { profileName: profile.displayName } });
});
