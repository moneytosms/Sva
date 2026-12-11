"use client";

import { useEffect, useSyncExternalStore } from "react";
import { openDb, request, transact } from "@/lib/db/idb";
import type { MessageKey } from "@/lib/i18n/messages";

// Only layout-safe content is listed here. Safety text (112 message, verification prompts) is never a section.
export const SCREEN_SECTIONS = {
  medicines: [
    { id: "doses", label: "customize.medicines.doses" },
    { id: "adherence", label: "customize.medicines.adherence" },
    { id: "refills", label: "customize.medicines.refills" },
  ],
  visits: [
    { id: "upcoming", label: "customize.visits.upcoming" },
    { id: "prepare", label: "customize.visits.prepare" },
    { id: "past", label: "customize.visits.past" },
    { id: "older", label: "customize.visits.older" },
  ],
  records: [
    { id: "consultations", label: "customize.records.consultations" },
    { id: "documents", label: "customize.records.documents" },
    { id: "readings", label: "customize.records.readings" },
    { id: "inbox", label: "customize.records.inbox" },
    { id: "summary", label: "customize.records.summary" },
    { id: "checklists", label: "customize.records.checklists" },
  ],
  help: [
    { id: "scam", label: "customize.help.scam" },
    { id: "report", label: "customize.help.report" },
    { id: "blood", label: "customize.help.blood" },
    { id: "places", label: "customize.help.places" },
    { id: "schemes", label: "customize.help.schemes" },
  ],
} as const satisfies Record<string, readonly { id: string; label: MessageKey }[]>;

export type ScreenId = keyof typeof SCREEN_SECTIONS;
export type SectionConfig = { id: string; visible: boolean };
export type ScreenLayouts = Readonly<Record<ScreenId, readonly SectionConfig[]>>;

export type ScreenLayoutState = {
  items: readonly SectionConfig[];
  toggle: (id: string) => void;
  move: (id: string, direction: "up" | "down") => void;
  reset: () => void;
};

export function defaultLayout(screen: ScreenId): readonly SectionConfig[] {
  return SCREEN_SECTIONS[screen].map(({ id }) => ({ id, visible: true }));
}

export const DEFAULT_LAYOUTS: ScreenLayouts = {
  medicines: defaultLayout("medicines"),
  visits: defaultLayout("visits"),
  records: defaultLayout("records"),
  help: defaultLayout("help"),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseScreen(screen: ScreenId, value: unknown): readonly SectionConfig[] {
  if (!Array.isArray(value)) return DEFAULT_LAYOUTS[screen];
  const known = new Set<string>(SCREEN_SECTIONS[screen].map((s) => s.id));
  const seen = new Set<string>();
  const out: SectionConfig[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const { id, visible } = entry;
    if (typeof id !== "string" || !known.has(id) || typeof visible !== "boolean" || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, visible });
  }
  if (out.length === 0) return DEFAULT_LAYOUTS[screen];
  for (const fallback of DEFAULT_LAYOUTS[screen]) if (!seen.has(fallback.id)) out.push({ ...fallback });
  // Never leave a screen empty, even if stored data hides everything.
  return out.some((s) => s.visible) ? out : DEFAULT_LAYOUTS[screen];
}

export function parseScreenLayouts(raw: string | null): ScreenLayouts {
  if (!raw) return DEFAULT_LAYOUTS;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return DEFAULT_LAYOUTS;
  }
  if (!isRecord(parsed)) return DEFAULT_LAYOUTS;
  return {
    medicines: parseScreen("medicines", parsed.medicines),
    visits: parseScreen("visits", parsed.visits),
    records: parseScreen("records", parsed.records),
    help: parseScreen("help", parsed.help),
  };
}

export function toggleSection(items: readonly SectionConfig[], id: string): readonly SectionConfig[] {
  const target = items.find((i) => i.id === id);
  if (!target) return items;
  // Hiding the last visible section would leave a blank screen.
  if (target.visible && items.filter((i) => i.visible).length === 1) return items;
  return items.map((i) => (i.id === id ? { ...i, visible: !i.visible } : i));
}

export function moveSection(items: readonly SectionConfig[], id: string, direction: "up" | "down"): readonly SectionConfig[] {
  const from = items.findIndex((i) => i.id === id);
  const to = from + (direction === "up" ? -1 : 1);
  if (from === -1 || to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

// Device preference only (section ids and visibility, no health data), stored in the IndexedDB "meta" store
// like the Today layout.
export const SCREEN_LAYOUT_KEY = "screenLayouts";

let current: ScreenLayouts = DEFAULT_LAYOUTS;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: ScreenLayouts): void {
  current = next;
  for (const l of listeners) l();
}

function withMeta<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  return openDb().then((db) => transact(db, ["meta"], mode, (t) => run(t.objectStore("meta"))).finally(() => db.close()));
}

function load(): void {
  loading ??= withMeta("readonly", async (store) => {
    const row = (await request(store.get(SCREEN_LAYOUT_KEY))) as { value?: unknown } | undefined;
    return typeof row?.value === "string" ? row.value : null;
  })
    .then((raw) => publish(parseScreenLayouts(raw)))
    .catch(() => {
      // IndexedDB unavailable: defaults show and changes last for this visit only.
    });
}

function save(screen: ScreenId, items: readonly SectionConfig[]): void {
  const next = { ...current, [screen]: items };
  publish(next);
  withMeta("readwrite", (store) => request(store.put({ key: SCREEN_LAYOUT_KEY, value: JSON.stringify(next) }))).catch(() => undefined);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useScreenLayout(screen: ScreenId): ScreenLayoutState {
  useEffect(load, []);
  const items = useSyncExternalStore(subscribe, () => current[screen], () => DEFAULT_LAYOUTS[screen]);
  return {
    items,
    toggle: (id) => save(screen, toggleSection(current[screen], id)),
    move: (id, direction) => save(screen, moveSection(current[screen], id, direction)),
    reset: () => save(screen, DEFAULT_LAYOUTS[screen]),
  };
}

/** Visible section ids in stored order. */
export function visibleIds(layout: ScreenLayoutState): string[] {
  return layout.items.filter((i) => i.visible).map((i) => i.id);
}
