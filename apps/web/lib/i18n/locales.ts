import { MESSAGES_EN, type MessageKey } from "./messages";
import type { EnMessageValue, ShortLocale, TranslatedMessageValue } from "./types";

// ml and hi may be absent until loaded; translate() falls back to English for anything missing.
export type RuntimeCatalog<K extends string> = {
  en: Record<K, EnMessageValue>;
  ml: Partial<Record<K, TranslatedMessageValue>>;
  hi: Partial<Record<K, TranslatedMessageValue>>;
};

export const LIVE: RuntimeCatalog<MessageKey> = { en: MESSAGES_EN, ml: {}, hi: {} };

const pending = new Map<ShortLocale, Promise<void>>();
const listeners = new Set<() => void>();
let version = 0;

export function loadLocale(l: ShortLocale): Promise<void> {
  if (l === "en" || Object.keys(LIVE[l]).length > 0) return Promise.resolve();
  let p = pending.get(l);
  if (!p) {
    p = (l === "ml"
      ? import("./locales/ml").then((m) => { LIVE.ml = m.ML; })
      : import("./locales/hi").then((m) => { LIVE.hi = m.HI; })
    ).then(
      () => {
        version++;
        for (const f of listeners) f();
      },
      (e: unknown) => {
        // Offline before the chunk was ever cached: stay on English and allow a later retry.
        pending.delete(l);
        throw e;
      },
    );
    pending.set(l, p);
  }
  return p;
}

export function subscribeLocales(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

export const localesVersion = (): number => version;
