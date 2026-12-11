"use client";

import { useEffect, useSyncExternalStore } from "react";
import { openDb, request, transact } from "@/lib/db/idb";

export type TodayWidgetId =
  | "doses"
  | "quick_actions"
  | "readings"
  | "upcoming"
  | "notes"
  | "readings_due"
  | "refills"
  | "circle"
  | "renewals";

export type TodayColumn = "left" | "right";

export type TodayWidgetConfig = {
  id: TodayWidgetId;
  visible: boolean;
  column: TodayColumn;
};

export type TodayLayoutState = {
  items: readonly TodayWidgetConfig[];
  toggle: (id: TodayWidgetId) => void;
  move: (id: TodayWidgetId, direction: "up" | "down") => void;
  setColumn: (id: TodayWidgetId, column: TodayColumn) => void;
  reset: () => void;
};

export const DEFAULT_TODAY_LAYOUT: readonly TodayWidgetConfig[] = [
  { id: "doses", visible: true, column: "left" },
  { id: "notes", visible: true, column: "left" },
  { id: "quick_actions", visible: true, column: "right" },
  { id: "readings", visible: true, column: "right" },
  { id: "upcoming", visible: true, column: "right" },
  { id: "readings_due", visible: true, column: "left" },
  { id: "refills", visible: true, column: "left" },
  { id: "circle", visible: true, column: "right" },
  { id: "renewals", visible: true, column: "right" },
];

const WIDGET_IDS: ReadonlySet<string> = new Set<TodayWidgetId>([
  "doses",
  "quick_actions",
  "readings",
  "upcoming",
  "notes",
  "readings_due",
  "refills",
  "circle",
  "renewals",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isWidgetId(value: unknown): value is TodayWidgetId {
  return typeof value === "string" && WIDGET_IDS.has(value);
}

function isColumn(value: unknown): value is TodayColumn {
  return value === "left" || value === "right";
}

export function parseTodayLayout(raw: string | null): readonly TodayWidgetConfig[] {
  if (!raw) return DEFAULT_TODAY_LAYOUT;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return DEFAULT_TODAY_LAYOUT;
  }
  if (!Array.isArray(parsed)) return DEFAULT_TODAY_LAYOUT;

  const seen = new Set<TodayWidgetId>();
  const valid: TodayWidgetConfig[] = [];
  for (const entry of parsed) {
    if (!isRecord(entry)) continue;
    const { id, visible, column } = entry;
    if (!isWidgetId(id) || typeof visible !== "boolean" || !isColumn(column)) {
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    valid.push({ id, visible, column });
  }

  if (valid.length === 0) return DEFAULT_TODAY_LAYOUT;

  for (const fallback of DEFAULT_TODAY_LAYOUT) {
    if (!seen.has(fallback.id)) {
      valid.push({ ...fallback });
    }
  }
  return valid;
}

// The layout is a device preference (widget ids, visibility, column only; no health data). It lives in
// the IndexedDB "meta" store like coach dismissals, so a reset clears it and profile deletion has nothing to chase.
export const LAYOUT_KEY = "todayLayout";

let current: readonly TodayWidgetConfig[] = DEFAULT_TODAY_LAYOUT;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(next: readonly TodayWidgetConfig[]): void {
  current = next;
  for (const l of listeners) l();
}

function withMeta<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => Promise<T>): Promise<T> {
  return openDb().then((db) => transact(db, ["meta"], mode, (t) => run(t.objectStore("meta"))).finally(() => db.close()));
}

function load(): void {
  loading ??= withMeta("readonly", async (store) => {
    const row = (await request(store.get(LAYOUT_KEY))) as { value?: unknown } | undefined;
    return typeof row?.value === "string" ? row.value : null;
  })
    .then((raw) => publish(parseTodayLayout(raw)))
    .catch(() => {
      // IndexedDB unavailable: the default layout shows and changes last for this visit only.
    });
}

function save(next: readonly TodayWidgetConfig[]): void {
  publish(next);
  withMeta("readwrite", (store) => request(store.put({ key: LAYOUT_KEY, value: JSON.stringify(next) }))).catch(() => undefined);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function moveWidget(items: readonly TodayWidgetConfig[], id: TodayWidgetId, direction: "up" | "down"): readonly TodayWidgetConfig[] {
  const next = [...items];
  const from = next.findIndex((item) => item.id === id);
  if (from === -1) return items;
  const step = direction === "up" ? -1 : 1;
  let to = from + step;
  // Swap with the nearest widget in the same column; other columns keep their order.
  while (to >= 0 && to < next.length && next[to].column !== next[from].column) to += step;
  if (to < 0 || to >= next.length) return items;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function setWidgetColumn(items: readonly TodayWidgetConfig[], id: TodayWidgetId, column: TodayColumn): readonly TodayWidgetConfig[] {
  const target = items.find((item) => item.id === id);
  if (!target || target.column === column) return items;
  return [...items.filter((item) => item.id !== id), { ...target, column }];
}

export function useTodayLayout(): TodayLayoutState {
  useEffect(load, []);
  const items = useSyncExternalStore(subscribe, () => current, () => DEFAULT_TODAY_LAYOUT);
  return {
    items,
    toggle: (id) => save(current.map((item) => (item.id === id ? { ...item, visible: !item.visible } : item))),
    move: (id, direction) => save(moveWidget(current, id, direction)),
    setColumn: (id, column) => save(setWidgetColumn(current, id, column)),
    reset: () => save(DEFAULT_TODAY_LAYOUT),
  };
}
