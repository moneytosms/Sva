import { describe, expect, it } from "vitest";
import {
  buildQueue,
  complete,
  current,
  defer,
  recap,
  reject,
  restore,
  resumeDeferred,
  type ReviewItem,
  type ReviewQueue,
} from "../lib/consultation/reviewQueue";

function freezeItems(items: ReviewItem[]): readonly ReviewItem[] {
  return Object.freeze(items.map((item) => Object.freeze({ ...item })));
}

function freezeQueue(q: ReviewQueue): ReviewQueue {
  return Object.freeze({
    items: freezeItems([...q.items]),
    order: Object.freeze([...q.order]),
    deferred: Object.freeze([...q.deferred]),
    done: Object.freeze([...q.done]),
    rejected: Object.freeze([...q.rejected]),
  });
}

function sampleItems(): readonly ReviewItem[] {
  return freezeItems([
    { id: "m1", kind: "medication", label: "Paracetamol 500 mg", uncertain: true },
    { id: "f1", kind: "followUp", label: "Follow up in 7 days", uncertain: false },
    { id: "m2", kind: "medication", label: "Amoxicillin 250 mg", uncertain: false },
    { id: "o1", kind: "measurement", label: "Blood pressure", uncertain: true },
    { id: "n1", kind: "note", label: "Drink plenty of fluids", uncertain: false },
  ]);
}

describe("reviewQueue", () => {
  it("orders certain items before uncertain items, preserving input order within each group", () => {
    const items = sampleItems();
    const q = buildQueue(items);

    expect(q.order).toEqual(["f1", "m2", "n1", "m1", "o1"]);
    expect(q.items.map((item) => item.id)).toEqual(["m1", "f1", "m2", "o1", "n1"]);
    expect(q.deferred).toEqual([]);
    expect(q.done).toEqual([]);
    expect(q.rejected).toEqual([]);
  });

  it("keeps only the first occurrence when duplicate ids appear in input", () => {
    const items = freezeItems([
      { id: "a", kind: "medication", label: "First A", uncertain: true },
      { id: "b", kind: "followUp", label: "First B", uncertain: false },
      { id: "a", kind: "note", label: "Duplicate A", uncertain: false },
      { id: "b", kind: "measurement", label: "Duplicate B", uncertain: true },
    ]);

    const q = buildQueue(items);

    expect(q.items).toEqual([
      { id: "a", kind: "medication", label: "First A", uncertain: true },
      { id: "b", kind: "followUp", label: "First B", uncertain: false },
    ]);
    expect(q.order).toEqual(["b", "a"]);
  });

  it("current skips deferred, done, and rejected items and returns null when none remain", () => {
    const q0 = freezeQueue(buildQueue(sampleItems()));
    expect(current(q0)?.id).toBe("f1");

    const q1 = freezeQueue(defer(q0, "f1"));
    expect(current(q1)?.id).toBe("m2");

    const q2 = freezeQueue(complete(q1, "m2"));
    expect(current(q2)?.id).toBe("n1");

    const q3 = freezeQueue(reject(q2, "n1"));
    expect(current(q3)?.id).toBe("m1");

    const q4 = freezeQueue(complete(q3, "m1"));
    const q5 = freezeQueue(reject(q4, "o1"));
    expect(current(q5)).toBeNull();
    expect(current(freezeQueue(buildQueue(freezeItems([]))))).toBeNull();
  });

  it("defer then resumeDeferred moves deferred items to the end of order and empties deferred", () => {
    const q0 = freezeQueue(buildQueue(sampleItems())); // order: f1, m2, n1, m1, o1
    const q1 = freezeQueue(defer(q0, "f1"));
    const q2 = freezeQueue(defer(q1, "m2"));

    expect(q2.deferred).toEqual(["f1", "m2"]);
    expect(current(q2)?.id).toBe("n1");

    const q3 = freezeQueue(resumeDeferred(q2));

    expect(q3).not.toBe(q2);
    expect(q3.deferred).toEqual([]);
    expect(q3.order).toEqual(["n1", "m1", "o1", "f1", "m2"]);
    expect(current(q3)?.id).toBe("n1");

    const q4 = freezeQueue(complete(q3, "n1"));
    const q5 = freezeQueue(complete(q4, "m1"));
    const q6 = freezeQueue(complete(q5, "o1"));
    expect(current(q6)?.id).toBe("f1");
  });

  it("defer is a no-op on done, rejected, already deferred, or unknown items", () => {
    const q0 = freezeQueue(buildQueue(sampleItems()));
    const qDone = freezeQueue(complete(q0, "f1"));
    const qDoneDeferred = defer(qDone, "f1");
    expect(qDoneDeferred).toEqual(qDone);
    expect(qDoneDeferred).not.toBe(qDone);

    const qRej = freezeQueue(reject(q0, "m2"));
    expect(defer(qRej, "m2")).toEqual(qRej);

    const qDef = freezeQueue(defer(q0, "n1"));
    expect(defer(qDef, "n1")).toEqual(qDef);

    expect(defer(q0, "missing")).toEqual(q0);
  });

  it("complete is idempotent and returns a new queue", () => {
    const q0 = freezeQueue(buildQueue(sampleItems()));
    const q1 = freezeQueue(complete(q0, "f1"));
    const q2 = complete(q1, "f1");

    expect(q1).not.toBe(q0);
    expect(q2).not.toBe(q1);
    expect(q2).toEqual(q1);
    expect(complete(q0, "unknown")).toEqual(q0);
  });

  it("reject then complete keeps the id in rejected only; complete then reject moves it out of done", () => {
    const q0 = freezeQueue(buildQueue(sampleItems()));

    const qRej = freezeQueue(reject(q0, "f1"));
    const qRejThenComp = complete(qRej, "f1");
    expect(qRejThenComp.rejected).toEqual(["f1"]);
    expect(qRejThenComp.done).toEqual([]);
    expect(qRejThenComp).toEqual(qRej);

    const qComp = freezeQueue(complete(q0, "m2"));
    const qCompThenRej = freezeQueue(reject(qComp, "m2"));
    expect(qCompThenRej.rejected).toEqual(["m2"]);
    expect(qCompThenRej.done).toEqual([]);

    expect(reject(qCompThenRej, "m2")).toEqual(qCompThenRej);
    expect(reject(q0, "unknown")).toEqual(q0);
  });

  it("complete and reject clear deferred status when acting on a deferred item", () => {
    const q0 = freezeQueue(buildQueue(sampleItems()));
    const qDef = freezeQueue(defer(defer(q0, "f1"), "m2"));

    const qComp = freezeQueue(complete(qDef, "f1"));
    expect(qComp.done).toEqual(["f1"]);
    expect(qComp.deferred).toEqual(["m2"]);

    const qRej = reject(qComp, "m2");
    expect(qRej.rejected).toEqual(["m2"]);
    expect(qRej.deferred).toEqual([]);
  });

  it("recap reports exact counts for total, uncertain, left, deferred, done, and rejected", () => {
    const q0 = freezeQueue(buildQueue(sampleItems())); // 5 items, 2 uncertain (m1, o1)
    const q1 = freezeQueue(complete(q0, "f1"));
    const q2 = freezeQueue(defer(q1, "m2"));
    const q3 = freezeQueue(reject(q2, "n1"));

    expect(recap(q3)).toEqual({
      total: 5,
      uncertain: 2,
      left: 2,
      deferred: 1,
      done: 1,
      rejected: 1,
    });

    const qEmpty = freezeQueue(buildQueue(freezeItems([])));
    expect(recap(qEmpty)).toEqual({
      total: 0,
      uncertain: 0,
      left: 0,
      deferred: 0,
      done: 0,
      rejected: 0,
    });
  });

  it("restore rebuilds queue state while ignoring unknown ids and enforcing invariants", () => {
    const items = sampleItems();
    const saved = Object.freeze({
      deferred: Object.freeze(["m1", "ghost-1", "f1", "m1"]),
      done: Object.freeze(["f1", "ghost-2", "n1", "n1"]),
      rejected: Object.freeze(["n1", "ghost-3", "m2"]),
    });

    const restored = restore(items, saved);

    expect(restored.order).toEqual(["f1", "m2", "n1", "m1", "o1"]);
    expect(restored.rejected).toEqual(["n1", "m2"]);
    expect(restored.done).toEqual(["f1"]);
    expect(restored.deferred).toEqual(["m1"]);
    expect(current(restored)?.id).toBe("o1");
    expect(recap(restored)).toEqual({
      total: 5,
      uncertain: 2,
      left: 1,
      deferred: 1,
      done: 1,
      rejected: 2,
    });
  });
});
