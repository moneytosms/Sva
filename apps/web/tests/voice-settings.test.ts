import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { openDb, request, transact } from "../lib/db/idb";
import { DEFAULT_VOICE_SETTINGS, readVoiceSettings, writeVoiceSettings } from "../lib/voice/settings";

let db: IDBDatabase;
beforeEach(async () => {
  db = await openDb(new IDBFactory());
});

const putRaw = (value: unknown) => transact(db, ["meta"], "readwrite", async (t) => void (await request(t.objectStore("meta").put({ key: "voiceSettings", value }))));

describe("voice settings", () => {
  it("defaults when nothing is stored: barge-in off, 900 ms", async () => {
    expect(await readVoiceSettings(db)).toEqual({ bargeIn: false, endSilenceMs: 900 });
    expect(DEFAULT_VOICE_SETTINGS.bargeIn).toBe(false);
  });

  it("round trips", async () => {
    await writeVoiceSettings(db, { bargeIn: true, endSilenceMs: 1300 });
    expect(await readVoiceSettings(db)).toEqual({ bargeIn: true, endSilenceMs: 1300 });
  });

  it("returns defaults for garbage", async () => {
    await putRaw("nope");
    expect(await readVoiceSettings(db)).toEqual(DEFAULT_VOICE_SETTINGS);
  });

  it("rejects endSilenceMs outside the allowed set", async () => {
    await putRaw({ bargeIn: true, endSilenceMs: 5 });
    expect(await readVoiceSettings(db)).toEqual(DEFAULT_VOICE_SETTINGS);
  });
});
