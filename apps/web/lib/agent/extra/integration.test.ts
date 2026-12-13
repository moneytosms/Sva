import { IDBFactory } from "fake-indexeddb";
import { expect, it } from "vitest";
import { openDb } from "@/lib/db/idb";
import { ObservationRepository } from "@/lib/db/observations";
import { ProfileRepository } from "@/lib/db/profiles";
import { SessionManager } from "@/lib/session/session";
import { answerConfirm, createAgentMemory, runAgentTurn, type AgentDeps } from "..";

it("records the spoken BP only after confirmation", async () => {
  const db = await openDb(new IDBFactory());
  const profiles = new ProfileRepository(db);
  await profiles.seedDemo();
  const [first] = await profiles.list();
  const profile = await profiles.setActive(first.id);
  if (!profile) throw new Error("No active test profile");
  const observations = new ObservationRepository(db);
  const memory = createAgentMemory();
  const deps: AgentDeps = {
    session: new SessionManager(profile.id), memory, profile, setLocale: async () => {},
    repos: { observations, consultations: null, plans: null, doses: null, notes: null, exporter: null, symptoms: null, documents: null, bills: null, inbox: null, sharing: null, refills: null, civicCards: null },
  };
  const events = [];
  for await (const event of runAgentTurn("I want to record my BP 130 over 85", deps)) {
    events.push(event.type);
    if (event.type === "confirm") {
      expect(await observations.list(profile.id)).toHaveLength(0);
      expect(event.card.readback).toContain("130/85");
      expect(event.card.readback).toContain("mmHg");
      answerConfirm(memory, true);
    }
  }
  expect(events).toContain("confirm");
  const rows = await observations.list(profile.id);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ valueRaw: "130/85", values: [130, 85], unit: "mmHg" });
});
