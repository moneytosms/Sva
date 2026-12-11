import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it, vi } from "vitest";
import { openDb } from "../lib/db/idb";
import { InboxRepository } from "../lib/db/inbox";
import { ProfileRepository } from "../lib/db/profiles";
import { pullInboxRelay } from "../lib/sharing/inboxRelay";
import { SessionManager } from "../lib/session/session";
import { seedTwo, TWO_PROFILES } from "./helpers/twoProfiles";

const item = { id: "4fdb3f4b-2ffd-45e1-a3f1-8a68c9777d66", source: "telegram" as const, kind: "text" as const, body: "Synthetic note", locale: "en-IN" as const,
  receivedAt: "2026-12-11T12:00:00.000Z", expiresAt: "2026-12-14T12:00:00.000Z" };

describe("Telegram inbox import", () => {
  it("acknowledges only after the local commit and reports duplicate delivery accurately", async () => {
    const manager = new SessionManager("profile");
    const list = vi.fn(async () => [item]);
    const store = vi.fn(async () => false);
    const ack = vi.fn(async () => true);
    expect(await pullInboxRelay(manager, manager.current(), { list, store, ack })).toEqual({ added: 0 });
    expect(store).toHaveBeenCalledWith("profile", expect.objectContaining({ source: "telegram", externalRef: item.id, text: item.body }));
    expect(ack).toHaveBeenCalledWith(item.id, expect.any(AbortSignal));
    expect(store.mock.invocationCallOrder[0]).toBeLessThan(ack.mock.invocationCallOrder[0]!);
  });

  it("commits once to IndexedDB when an acknowledgement fails and the server retries the item", async () => {
    const factory = new IDBFactory();
    const db = await openDb(factory);
    try {
      const profiles = new ProfileRepository(db);
      const [profile] = TWO_PROFILES;
      await seedTwo(profiles);
      await profiles.setActive(profile!.id);
      const manager = new SessionManager(profile!.id);
      const repo = new InboxRepository(db);
      const ack = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      const deps = {
        list: async () => [item],
        store: async (id: string, input: Parameters<InboxRepository["add"]>[1]) => (await repo.add(id, input)).created,
        ack,
      };
      expect(await pullInboxRelay(manager, manager.current(), deps)).toEqual({ added: 1 });
      expect(await pullInboxRelay(manager, manager.current(), deps)).toEqual({ added: 0 });
      expect(await repo.list(profile!.id)).toEqual([expect.objectContaining({
        source: "telegram", externalRef: item.id, text: item.body,
      })]);
      expect(ack).toHaveBeenCalledTimes(2);
    } finally {
      db.close();
    }
  });

  it("ignores a stale account download before it can write locally", async () => {
    const manager = new SessionManager("profile");
    const controller = new AbortController();
    const list = vi.fn(async () => {
      controller.abort();
      return [item];
    });
    const store = vi.fn(async () => true);
    const ack = vi.fn(async () => true);
    expect(await pullInboxRelay(manager, manager.current(), { list, store, ack, signal: controller.signal })).toEqual({ added: 0 });
    expect(store).not.toHaveBeenCalled();
    expect(ack).not.toHaveBeenCalled();
  });

  it("does not delete a remote item after local write failure or a profile switch", async () => {
    const manager = new SessionManager("profile");
    const list = vi.fn(async () => [item]);
    const ack = vi.fn(async () => true);
    const rejected = vi.fn(async () => { throw new Error("storage unavailable"); });
    expect(await pullInboxRelay(manager, manager.current(), { list, store: rejected, ack })).toEqual({ added: 0 });
    const switched = vi.fn(async () => { manager.switchTo("another"); return true; });
    expect(await pullInboxRelay(manager, manager.current(), { list, store: switched, ack })).toEqual({ added: 0 });
    expect(ack).not.toHaveBeenCalled();
  });
});
