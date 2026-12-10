import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { useProfiles, useSession } from "@/components/ProfileProvider";
import { openDb, request, transact } from "@/lib/db/idb";
import { StaleSessionError } from "@/lib/session/session";

// Device-wide voice preferences (#122). Stored in the existing "meta" store, never per profile.
export const END_SILENCE_CHOICES = [700, 900, 1300] as const;

export type VoiceSettings = { bargeIn: boolean; endSilenceMs: 700 | 900 | 1300 };

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = { bargeIn: false, endSilenceMs: 900 };

const KEY = "voiceSettings";

const Schema = z.object({
  bargeIn: z.boolean(),
  endSilenceMs: z.union([z.literal(700), z.literal(900), z.literal(1300)]),
});

export function readVoiceSettings(db: IDBDatabase): Promise<VoiceSettings> {
  return transact(db, ["meta"], "readonly", async (t) => {
    const row = (await request(t.objectStore("meta").get(KEY))) as { key: string; value: unknown } | undefined;
    const parsed = Schema.safeParse(row?.value);
    return parsed.success ? parsed.data : DEFAULT_VOICE_SETTINGS;
  });
}

export function writeVoiceSettings(db: IDBDatabase, s: VoiceSettings): Promise<void> {
  return transact(db, ["meta"], "readwrite", async (t) => {
    await request(t.objectStore("meta").put({ key: KEY, value: s }));
  });
}

// `loaded` is false until the stored value is read, so a switch never flashes the wrong state.
// If IndexedDB is unavailable the defaults apply and changes last for this visit only.
export function useVoiceSettings() {
  const { session } = useProfiles();
  const s = useSession();
  const [settings, setSettings] = useState<VoiceSettings>(DEFAULT_VOICE_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);
  const dbRef = useRef<Promise<IDBDatabase> | null>(null);
  const current = useRef(settings);
  useEffect(() => {
    current.current = settings;
  }, [settings]);

  useEffect(() => {
    let live = true;
    const opened = Promise.resolve().then(() => openDb());
    dbRef.current = opened;
    session
      .guard(
        s,
        opened.then((db) => readVoiceSettings(db)),
      )
      .then((v) => {
        if (!live) return;
        setSettings(v);
        setLoaded(true);
      })
      .catch((e: unknown) => {
        if (live && !(e instanceof StaleSessionError)) setLoaded(true);
      });
    return () => {
      live = false;
      opened.then((db) => db.close()).catch(() => undefined);
    };
  }, [session, s]);

  const update = useCallback((patch: Partial<VoiceSettings>) => {
    const next = { ...current.current, ...patch };
    setSettings(next);
    setSaved(false);
    dbRef.current
      ?.then((db) => writeVoiceSettings(db, next))
      .then(() => setSaved(true))
      .catch(() => undefined);
  }, []);

  return { settings, loaded, saved, update };
}
