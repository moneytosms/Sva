export type ReviewKind = "medication" | "followUp" | "measurement" | "note";

export type ReviewItem = {
  id: string;
  kind: ReviewKind;
  label: string;
  uncertain: boolean;
};

export type ReviewQueue = {
  readonly items: readonly ReviewItem[];
  readonly order: readonly string[];
  readonly deferred: readonly string[];
  readonly done: readonly string[];
  readonly rejected: readonly string[];
};

function cloneQueue(q: ReviewQueue, patch: Partial<ReviewQueue> = {}): ReviewQueue {
  return {
    items: (patch.items ?? q.items).map((item) => ({ ...item })),
    order: [...(patch.order ?? q.order)],
    deferred: [...(patch.deferred ?? q.deferred)],
    done: [...(patch.done ?? q.done)],
    rejected: [...(patch.rejected ?? q.rejected)],
  };
}

function uniqueValid(
  ids: readonly string[],
  valid: ReadonlySet<string>,
  exclude: ReadonlySet<string> = new Set(),
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (!valid.has(id) || exclude.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function hasItem(q: ReviewQueue, id: string): boolean {
  return q.items.some((item) => item.id === id);
}

/** Build a review queue with certain items ordered before uncertain ones, keeping first duplicate id. */
export function buildQueue(items: readonly ReviewItem[]): ReviewQueue {
  const seen = new Set<string>();
  const deduped: ReviewItem[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push({ ...item });
  }
  const certain = deduped.filter((item) => !item.uncertain).map((item) => item.id);
  const uncertain = deduped.filter((item) => item.uncertain).map((item) => item.id);
  return {
    items: deduped,
    order: [...certain, ...uncertain],
    deferred: [],
    done: [],
    rejected: [],
  };
}

/** Return the next pending item in order, skipping done, rejected, and deferred items. */
export function current(q: ReviewQueue): ReviewItem | null {
  const skip = new Set([...q.done, ...q.rejected, ...q.deferred]);
  const byId = new Map(q.items.map((item) => [item.id, item]));
  for (const id of q.order) {
    if (skip.has(id)) continue;
    const item = byId.get(id);
    if (item) return { ...item };
  }
  return null;
}

/** Mark an item as deferred unless it is already done, rejected, deferred, or unknown. */
export function defer(q: ReviewQueue, id: string): ReviewQueue {
  if (!hasItem(q, id)) return cloneQueue(q);
  if (q.done.includes(id) || q.rejected.includes(id) || q.deferred.includes(id)) {
    return cloneQueue(q);
  }
  return cloneQueue(q, { deferred: [...q.deferred, id] });
}

/** Move deferred item ids to the end of the review order and clear the deferred list. */
export function resumeDeferred(q: ReviewQueue): ReviewQueue {
  const orderSet = new Set(q.order);
  const moved = uniqueValid(q.deferred, orderSet);
  if (moved.length === 0) return cloneQueue(q, { deferred: [] });
  const movedSet = new Set(moved);
  return cloneQueue(q, {
    order: [...q.order.filter((id) => !movedSet.has(id)), ...moved],
    deferred: [],
  });
}

/** Mark an item as done (idempotent; ignored if rejected or unknown). */
export function complete(q: ReviewQueue, id: string): ReviewQueue {
  if (!hasItem(q, id) || q.rejected.includes(id)) return cloneQueue(q);
  const deferred = q.deferred.filter((itemId) => itemId !== id);
  const done = q.done.includes(id) ? q.done : [...q.done, id];
  return cloneQueue(q, { deferred, done });
}

/** Mark an item as rejected (idempotent; ensures the id is never also in done). */
export function reject(q: ReviewQueue, id: string): ReviewQueue {
  if (!hasItem(q, id)) return cloneQueue(q);
  const deferred = q.deferred.filter((itemId) => itemId !== id);
  const done = q.done.filter((itemId) => itemId !== id);
  const rejected = q.rejected.includes(id) ? q.rejected : [...q.rejected, id];
  return cloneQueue(q, { deferred, done, rejected });
}

/** Summarize counts for the review queue. */
export function recap(q: ReviewQueue): {
  total: number;
  uncertain: number;
  left: number;
  deferred: number;
  done: number;
  rejected: number;
} {
  const valid = new Set(q.items.map((item) => item.id));
  const rejected = new Set(q.rejected.filter((id) => valid.has(id)));
  const done = new Set(q.done.filter((id) => valid.has(id) && !rejected.has(id)));
  const deferred = new Set(q.deferred.filter((id) => valid.has(id) && !rejected.has(id) && !done.has(id)));
  const left = new Set(
    q.order.filter((id) => valid.has(id) && !rejected.has(id) && !done.has(id) && !deferred.has(id)),
  ).size;
  return {
    total: q.items.length,
    uncertain: q.items.filter((item) => item.uncertain).length,
    left,
    deferred: deferred.size,
    done: done.size,
    rejected: rejected.size,
  };
}

/** Return checked vs total counts for the review progress header. */
export function progress(q: ReviewQueue): { checked: number; total: number } {
  const r = recap(q);
  return { checked: r.done + r.rejected, total: r.total };
}

/** Restore saved deferred/done/rejected lists onto items, ignoring unknown ids. */
export function restore(
  items: readonly ReviewItem[],
  saved: { deferred: readonly string[]; done: readonly string[]; rejected: readonly string[] },
): ReviewQueue {
  const base = buildQueue(items);
  const valid = new Set(base.order);
  const rejected = uniqueValid(saved.rejected, valid);
  const rejectedSet = new Set(rejected);
  const done = uniqueValid(saved.done, valid, rejectedSet);
  const settled = new Set([...rejected, ...done]);
  const deferred = uniqueValid(saved.deferred, valid, settled);
  return {
    ...base,
    deferred,
    done,
    rejected,
  };
}
