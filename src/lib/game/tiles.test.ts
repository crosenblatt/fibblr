import { describe, expect, it } from "vitest";
import { createBag, isBlankTile, sortRackTiles } from "./tiles";
import { BAG_COUNTS, BLANK, BLANK_COUNT } from "./types";

describe("bag and rack helpers", () => {
  it("uses official Yushino tile counts plus two blanks", () => {
    const bag = createBag(() => 0.5);
    expect(bag.filter(isBlankTile)).toHaveLength(BLANK_COUNT);
    const expectedDigits = BAG_COUNTS.reduce((sum, count) => sum + count, 0);
    expect(bag).toHaveLength(expectedDigits + BLANK_COUNT);
    for (let digit = 0; digit <= 9; digit++) {
      expect(bag.filter((tile) => tile === digit)).toHaveLength(BAG_COUNTS[digit]!);
    }
  });

  it("sorts digits then blanks", () => {
    const sorted = sortRackTiles([
      { digit: 9, i: 0 },
      { digit: BLANK, i: 1 },
      { digit: 2, i: 2 },
      { digit: 2, i: 3 },
    ]);
    expect(sorted.map((t) => t.digit)).toEqual([2, 2, 9, BLANK]);
  });
});
