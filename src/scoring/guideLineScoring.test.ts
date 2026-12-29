import { describe, it, expect } from "vitest";
import { applyDropPoints, applyGuidelineClearScore } from "./guideLineScoring";

describe("guideline scoring", () => {
  it("scores a Quad with level multiplier", () => {
    const res = applyGuidelineClearScore({
      state: { score: 0, level: 3, combo: -1, backToBack: false },
      linesCleared: 4,
      spin: { kind: "NONE" },
      perfectClear: false,
    });
    expect(res.gained).toBe(800 * 3); // first in chain: combo becomes 0 => +0
    expect(res.next.combo).toBe(0);
    expect(res.next.backToBack).toBe(true);
  });

  it("applies B2B 1.5x on eligible clears", () => {
    const res = applyGuidelineClearScore({
      state: { score: 0, level: 1, combo: -1, backToBack: true },
      linesCleared: 4,
      spin: { kind: "NONE" },
      perfectClear: false,
    });
    expect(res.gained).toBe(Math.floor(800 * 1.5)); // combo 0 => +0
    expect(res.b2bApplied).toBe(true);
  });

  it("scores T-Spin Double", () => {
    const res = applyGuidelineClearScore({
      state: { score: 0, level: 2, combo: -1, backToBack: false },
      linesCleared: 2,
      spin: { kind: "TSPIN", mini: false },
      perfectClear: false,
    });
    expect(res.gained).toBe(1200 * 2); // combo 0 => +0
    expect(res.next.backToBack).toBe(true);
  });

  it("breaks B2B on a normal SINGLE", () => {
    const res = applyGuidelineClearScore({
      state: { score: 0, level: 1, combo: -1, backToBack: true },
      linesCleared: 1,
      spin: { kind: "NONE" },
      perfectClear: false,
    });
    expect(res.next.backToBack).toBe(false);
  });

  it.each([
    { linesCleared: 0, base: 0, bonus: 0 },
    { linesCleared: 1, base: 100, bonus: 800 },
    { linesCleared: 2, base: 300, bonus: 1200 },
    { linesCleared: 3, base: 500, bonus: 1800 },
    { linesCleared: 4, base: 800, bonus: 2000 },
  ] as const)(
    "scores the Perfect Clear bonus for $linesCleared lines at level 2",
    ({ linesCleared, base, bonus }) => {
      const res = applyGuidelineClearScore({
        state: { score: 0, level: 2, combo: -1, backToBack: false },
        linesCleared,
        spin: { kind: "NONE" },
        perfectClear: true,
      });
      expect(res.gained).toBe((base + bonus) * 2);
    },
  );

  it("applies the B2B multiplier only to the base of a Perfect Clear Quad", () => {
    const res = applyGuidelineClearScore({
      state: { score: 500, level: 3, combo: 1, backToBack: true },
      linesCleared: 4,
      spin: { kind: "NONE" },
      perfectClear: true,
    });
    expect(res.b2bApplied).toBe(true);
    expect(res.next.combo).toBe(2);
    expect(res.gained).toBe((800 * 1.5 + 50 * 2 + 3200) * 3);
    expect(res.next.score).toBe(500 + res.gained);
  });

  it("soft drop gives +1 per cell (no level multiplier)", () => {
    const s = { score: 0, level: 10, combo: -1, backToBack: false };
    expect(applyDropPoints(s, "SOFT", 5).next.score).toBe(5);
  });

  it("hard drop gives +2 per cell (no level multiplier)", () => {
    const s = { score: 7, level: 3, combo: 0, backToBack: true };
    expect(applyDropPoints(s, "HARD", 4).next.score).toBe(7 + 8);
  });
});
