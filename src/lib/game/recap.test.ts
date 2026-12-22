import { describe, expect, it } from "vitest";
import { analyzeTurn, boardBefore, missedOpportunities, summarize, type RecapTurn } from "./recap";
import { idx } from "./board";
import { BLANK } from "./types";

const turns: RecapTurn[] = [
  {
    guestId: "a",
    kind: "play",
    rack: [1, 1, 2, 3, 5, 9, 9],
    placements: [
      { row: 7, col: 7, digit: 1 },
      { row: 7, col: 8, digit: 2 },
    ],
    swapped: [],
    score: 6,
  },
  { guestId: "b", kind: "swap", rack: [4, 4, 6], placements: [], swapped: [4, 4], score: 0 },
  { guestId: "a", kind: "pass", rack: [1, 3, 5, BLANK], placements: [], swapped: [], score: 0 },
  { guestId: "b", kind: "forfeit", rack: [6, 7], placements: [], swapped: [], score: 0 },
];

const players = [
  { guestId: "a", name: "A", score: 2, finalRack: [1, 3, 5, BLANK] },
  { guestId: "b", name: "B", score: 0, finalRack: [6, 7] },
];

describe("recap", () => {
  it("counts every tile received, including swapped ones", () => {
    const [a, b] = summarize(players, turns);
    expect(a!.tiles).toEqual([0, 2, 1, 1, 0, 1, 0, 0, 0, 0]);
    expect(a!.blanks).toBe(1);
    expect(a!.adjustment).toBe(-4);
    expect(a!).toMatchObject({ plays: 1, passes: 1, bestTurn: 0, averagePerPlay: 6 });
    expect(b!.tiles).toEqual([0, 0, 0, 0, 2, 0, 1, 1, 0, 0]);
    expect(b!).toMatchObject({ plays: 0, swaps: 1, bestTurn: null });
  });

  it("rebuilds the board as it stood before a turn", () => {
    expect(boardBefore(turns, 0).board.every((cell) => cell === null)).toBe(true);
    expect(boardBefore(turns, 1).board[idx(7, 8)]).toBe(2);
  });

  it("ranks missed points and ignores a forfeit", () => {
    const analysis = turns.map((_, i) => analyzeTurn(turns, i));
    expect(analysis[3]).toBeNull();
    const a = missedOpportunities(turns, analysis, "a");
    expect(a.misses[0]!.missed).toBeGreaterThanOrEqual(a.misses.at(-1)!.missed);
    expect(a.efficiency).toBeGreaterThan(0);
    expect(a.efficiency).toBeLessThan(1);
    expect(missedOpportunities(turns, analysis, "b").misses).toHaveLength(1);
  });
});
