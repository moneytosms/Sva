import { describe, expect, it } from "vitest";
import {
  OVERLAP_MS,
  WINDOW_MS,
  planWindows,
  reconcile,
  toSegments,
  type AbsWord,
  type RecWindow,
  type WindowResult,
} from "@/lib/consultation/longform";

describe("planWindows", () => {
  it("returns empty array for zero or negative duration", () => {
    expect(planWindows(0)).toEqual([]);
    expect(planWindows(-500)).toEqual([]);
  });

  it("returns one window 0-10000 for 10_000 ms", () => {
    expect(planWindows(10_000)).toEqual([{ index: 0, startMs: 0, endMs: 10_000 }]);
  });

  it("plans overlapping 30s windows with 2s overlap for 70_000 ms", () => {
    expect(WINDOW_MS).toBe(30_000);
    expect(OVERLAP_MS).toBe(2_000);
    expect(planWindows(70_000)).toEqual([
      { index: 0, startMs: 0, endMs: 30_000 },
      { index: 1, startMs: 28_000, endMs: 58_000 },
      { index: 2, startMs: 56_000, endMs: 70_000 },
    ]);
  });

  it("stops cleanly when a window ends at exact duration", () => {
    expect(planWindows(30_000)).toEqual([{ index: 0, startMs: 0, endMs: 30_000 }]);
    expect(planWindows(58_000)).toEqual([
      { index: 0, startMs: 0, endMs: 30_000 },
      { index: 1, startMs: 28_000, endMs: 58_000 },
    ]);
  });

  it("throws RangeError when overlapMs >= windowMs or bounds are invalid", () => {
    expect(() => planWindows(1000, 1000, 1000)).toThrow(RangeError);
    expect(() => planWindows(1000, 1000, 1500)).toThrow(RangeError);
    expect(() => planWindows(1000, 0, 0)).toThrow(RangeError);
    expect(() => planWindows(1000, 1000, -1)).toThrow(RangeError);
  });
});

describe("reconcile", () => {
  const w0: RecWindow = { index: 0, startMs: 0, endMs: 30_000 };
  const w1: RecWindow = { index: 1, startMs: 28_000, endMs: 58_000 };
  const w2: RecWindow = { index: 2, startMs: 56_000, endMs: 70_000 };

  it("returns empty words and unheard for empty results", () => {
    expect(reconcile([])).toEqual({ words: [], unheard: [] });
  });

  it("deduplicates overlap at midpoint cut (29000) keeping word < cut from earlier window", () => {
    const r0: WindowResult = {
      window: w0,
      uncertain: false,
      failed: false,
      words: [
        { text: "take", startMs: 27_800, endMs: 28_300 },
        { text: "tablet", startMs: 28_500, endMs: 29_200 }, // midpoint 28_850 < 29_000
        { text: "morning", startMs: 29_100, endMs: 29_800 }, // midpoint 29_450 >= 29_000 (dropped from w0)
      ],
    };
    const r1: WindowResult = {
      window: w1,
      uncertain: false,
      failed: false,
      words: [
        { text: "tablet", startMs: 500, endMs: 1_200 }, // abs 28_500-29_200, midpoint 28_850 < 29_000 (dropped from w1)
        { text: "morning", startMs: 1_100, endMs: 1_800 }, // abs 29_100-29_800, midpoint 29_450 >= 29_000
      ],
    };

    // Pass out of order to verify sorting by window.index
    const out = reconcile([r1, r0]);
    expect(out.unheard).toEqual([]);
    expect(out.words).toEqual([
      { text: "take", startMs: 27_800, endMs: 28_300, uncertain: false },
      { text: "tablet", startMs: 28_500, endMs: 29_200, uncertain: false },
      { text: "morning", startMs: 29_100, endMs: 29_800, uncertain: false },
    ]);
  });

  it("keeps all words after its cut in the last window so the final sentence is never dropped", () => {
    const r0: WindowResult = {
      window: w0,
      uncertain: false,
      failed: false,
      words: [{ text: "take", startMs: 1_000, endMs: 1_500 }],
    };
    const r1: WindowResult = {
      window: w1,
      uncertain: false,
      failed: false,
      words: [{ text: "daily", startMs: 10_000, endMs: 10_500 }],
    };
    const r2: WindowResult = {
      window: w2,
      uncertain: false,
      failed: false,
      words: [
        { text: "after", startMs: 1_000, endMs: 1_350 }, // abs 57_000-57_350, midpoint 57_175 >= 57_000
        { text: "food", startMs: 1_400, endMs: 1_800 }, // abs 57_400-57_800, midpoint 57_600 >= 57_000
      ],
    };

    const out = reconcile([r0, r1, r2]);
    expect(out.unheard).toEqual([]);
    expect(out.words.map((w) => w.text)).toEqual(["take", "daily", "after", "food"]);
    expect(out.words.slice(2)).toEqual([
      { text: "after", startMs: 57_000, endMs: 57_350, uncertain: false },
      { text: "food", startMs: 57_400, endMs: 57_800, uncertain: false },
    ]);
  });

  it("yields an Unheard span for a failed middle window while neighbours keep theirs", () => {
    const r0: WindowResult = {
      window: w0,
      uncertain: false,
      failed: false,
      words: [
        { text: "one", startMs: 1_000, endMs: 1_500 },
        { text: "dropped", startMs: 29_200, endMs: 29_600 }, // >= 29_000 cut
      ],
    };
    const r1: WindowResult = {
      window: w1,
      uncertain: false,
      failed: true,
      words: [{ text: "ignored", startMs: 5_000, endMs: 5_500 }],
    };
    const r2: WindowResult = {
      window: w2,
      uncertain: true,
      failed: false,
      words: [{ text: "last", startMs: 1_500, endMs: 2_000 }], // abs 57_500-58_000
    };

    const out = reconcile([r0, r1, r2]);
    expect(out.words).toEqual([
      { text: "one", startMs: 1_000, endMs: 1_500, uncertain: false },
      { text: "last", startMs: 57_500, endMs: 58_000, uncertain: true },
    ]);
    expect(out.unheard).toEqual([{ startMs: 29_000, endMs: 57_000 }]);
  });

  it("handles failed first and last windows and single failed window", () => {
    const outFirst = reconcile([
      { window: w0, uncertain: false, failed: true, words: [] },
      { window: w1, uncertain: false, failed: false, words: [{ text: "ok", startMs: 2_000, endMs: 2_500 }] },
    ]);
    expect(outFirst.unheard).toEqual([{ startMs: 0, endMs: 29_000 }]);
    expect(outFirst.words).toEqual([{ text: "ok", startMs: 30_000, endMs: 30_500, uncertain: false }]);

    const outLast = reconcile([
      { window: w0, uncertain: false, failed: false, words: [{ text: "ok", startMs: 1_000, endMs: 1_500 }] },
      { window: w1, uncertain: false, failed: true, words: [] },
    ]);
    expect(outLast.unheard).toEqual([{ startMs: 29_000, endMs: 58_000 }]);

    const outSingle = reconcile([{ window: w0, uncertain: false, failed: true, words: [] }]);
    expect(outSingle).toEqual({ words: [], unheard: [{ startMs: 0, endMs: 30_000 }] });
  });

  it("carries uncertainty from window to its words", () => {
    const out = reconcile([
      {
        window: w0,
        uncertain: true,
        failed: false,
        words: [{ text: "maybe", startMs: 100, endMs: 500 }],
      },
    ]);
    expect(out.words).toEqual([{ text: "maybe", startMs: 100, endMs: 500, uncertain: true }]);
  });
});

describe("toSegments", () => {
  const word = (text: string, startMs: number, endMs: number, uncertain = false): AbsWord => ({
    text,
    startMs,
    endMs,
    uncertain,
  });

  it("returns empty array for empty input", () => {
    expect(toSegments([], [])).toEqual([]);
  });

  it("splits at a 2000 ms pause, not at a 1000 ms pause", () => {
    const words: AbsWord[] = [
      word("Take", 0, 400),
      word("one", 1_400, 1_800), // 1000 ms pause -> same segment
      word("Daily", 3_800, 4_200), // 2000 ms pause -> new segment
    ];
    expect(toSegments(words, [])).toEqual([
      { text: "Take one", startMs: 0, endMs: 1_800, uncertain: false },
      { text: "Daily", startMs: 3_800, endMs: 4_200, uncertain: false },
    ]);
  });

  it("splits at a break at 60000 even with no pause there", () => {
    const words: AbsWord[] = [
      word("before", 59_500, 60_000),
      word("after", 60_000, 60_400),
    ];
    expect(toSegments(words, [60_000])).toEqual([
      { text: "before", startMs: 59_500, endMs: 60_000, uncertain: false },
      { text: "after", startMs: 60_000, endMs: 60_400, uncertain: false },
    ]);
  });

  it("splits when duration exceeds maxMs", () => {
    const words: AbsWord[] = Array.from({ length: 62 }, (_, i) =>
      word(`w${i}`, i * 1_000, i * 1_000 + 500),
    );
    const segs = toSegments(words, []);
    expect(segs).toHaveLength(2);
    expect(segs[0].startMs).toBe(0);
    expect(segs[0].endMs).toBe(59_500);
    expect(segs[1].startMs).toBe(60_000);
    expect(segs[1].endMs).toBe(61_500);
  });

  it("never makes a segment longer than 5000 code points with Malayalam text", () => {
    // Each Malayalam word is 12 code points; 500 words would exceed 5000 code points.
    const mlWord = "രാവിലെകഴിക്ക";
    expect([...mlWord].length).toBe(12);
    const words: AbsWord[] = Array.from({ length: 500 }, (_, i) =>
      word(mlWord, i * 100, i * 100 + 80),
    );
    const segs = toSegments(words, [], { maxMs: 1_000_000 });
    expect(segs.length).toBeGreaterThan(1);
    for (const s of segs) {
      expect([...s.text].length).toBeLessThanOrEqual(5000);
    }
    expect(segs.map((s) => s.text).join(" ")).toBe(words.map((w) => w.text).join(" "));
  });

  it("counts code points rather than UTF-16 code units for maxChars", () => {
    // 5 astral characters (each has UTF-16 .length === 2, code-point length === 1)
    const astral = "𐐷𐐷𐐷𐐷𐐷";
    expect(astral.length).toBe(10);
    expect([...astral].length).toBe(5);

    const words = [word(astral, 0, 100), word(astral, 100, 200)];
    // Joined = 5 + 1 + 5 = 11 code points (UTF-16 length = 21)
    const segs = toSegments(words, [], { maxChars: 11 });
    expect(segs).toHaveLength(1);
    expect([...segs[0].text].length).toBe(11);
  });

  it("carries uncertainty from window to words to segment", () => {
    const rec = reconcile([
      {
        window: { index: 0, startMs: 0, endMs: 30_000 },
        uncertain: false,
        failed: false,
        words: [{ text: "take", startMs: 1_000, endMs: 1_400 }],
      },
      {
        window: { index: 1, startMs: 28_000, endMs: 58_000 },
        uncertain: true,
        failed: false,
        words: [
          { text: "metformin", startMs: 1_200, endMs: 1_800 }, // abs 29_200-29_800
          { text: "daily", startMs: 3_500, endMs: 4_000 }, // abs 31_500-32_000 (1700 ms pause -> new segment)
        ],
      },
    ]);
    // Put a word close to 29200 in window 0? Let's test both: mixed uncertain + certain in one segment, and pure certain.
    const mixedSegs = toSegments(
      [
        rec.words[0],
        { ...rec.words[1], startMs: 1_600, endMs: 2_000 },
        rec.words[2],
      ],
      [],
    );
    expect(mixedSegs).toEqual([
      { text: "take metformin", startMs: 1_000, endMs: 2_000, uncertain: true },
      { text: "daily", startMs: 31_500, endMs: 32_000, uncertain: true },
    ]);
  });
});
