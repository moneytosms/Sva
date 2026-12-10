"use client";

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useProfiles } from "@/components/ProfileProvider";
import { loadLocale, localesVersion, subscribeLocales } from "./locales";
import { createT, toShort, type TFunction } from "./t";
import type { LocaleCode } from "./types";

export type I18n = { locale: LocaleCode; t: TFunction; setOverrideLocale: (l: LocaleCode | null) => void };

// Starts loading a non-English locale and returns a counter that bumps once it has loaded.
export function useLocaleLoad(locale: LocaleCode): number {
  useEffect(() => {
    loadLocale(toShort(locale)).catch(() => {
      // English fallback stays on screen; the next locale change or reload retries.
    });
  }, [locale]);
  return useSyncExternalStore(subscribeLocales, localesVersion, () => 0);
}

// A t for a locale other than the screen's (the emergency card's own language), loaded on demand like the UI locale.
export function useTFor(locale: LocaleCode): TFunction {
  const loaded = useLocaleLoad(locale);
  return useMemo(() => createT(locale), [locale, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
}

const Ctx = createContext<I18n | null>(null);

// The override serves pre-profile UI (language choice before a profile exists) and isolated tests.
export function useLocaleState(overrideLocale?: LocaleCode): I18n {
  const { active } = useProfiles();
  const [override, setOverrideLocale] = useState<LocaleCode | null>(overrideLocale ?? null);
  const locale = override ?? active?.locale ?? "en-IN";
  const loaded = useLocaleLoad(locale);
  // `loaded` changes when the locale's strings arrive, giving consumers a fresh t to re-render with.
  const t = useMemo(() => createT(locale), [locale, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => ({ locale, t, setOverrideLocale }), [locale, t]);
}

function Own({ overrideLocale, children }: { overrideLocale?: LocaleCode; children: React.ReactNode }) {
  return <Ctx value={useLocaleState(overrideLocale)}>{children}</Ctx>;
}

// Pass `value` when the mounting component already needs `t` itself (AppShell); otherwise the provider owns the state.
export function LocaleProvider({ value, overrideLocale, children }: { value?: I18n; overrideLocale?: LocaleCode; children: React.ReactNode }) {
  if (value) return <Ctx value={value}>{children}</Ctx>;
  return <Own overrideLocale={overrideLocale}>{children}</Own>;
}

export function useI18n(): I18n {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n must be used inside LocaleProvider");
  return v;
}

export const useLocale = (): LocaleCode => useI18n().locale;
export const useT = (): TFunction => useI18n().t;
