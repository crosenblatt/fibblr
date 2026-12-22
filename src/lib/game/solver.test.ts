import { describe, expect, it } from "vitest";
import { emptyBlanks, emptyBoard, idx } from "./board";
import { passMove, playMove, previewPlay, startGame } from "./move";
import { bestPlay, rankedPlays } from "./solver";
import { BLANK, BOARD_SIZE, type GameState, type Placement } from "./types";

function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Exhaustive search over every one- and two-tile placement. */
function bruteForce(state: GameState, rack: number[]): number {
  let best = 0;
  const squares = state.board.flatMap((cell, i) =>
    cell === null ? [{ row: Math.floor(i / BOARD_SIZE), col: i % BOARD_SIZE }] : [],
  );
  const options = (tile: number) =>
    tile === BLANK
      ? Array.from({ length: 10 }, (_, digit) => ({ digit, blank: true }))
      : [{ digit: tile, blank: false }];
  const consider = (placements: Placement[]) => {
    const result = previewPlay(state.board, placements, state.blanks);
    if (result.ok) best = Math.max(best, result.score);
  };
  for (const a of squares) {
    for (const first of options(rack[0]!)) consider([{ ...a, ...first }]);
    for (const first of options(rack[1]!)) consider([{ ...a, ...first }]);
    for (const b of squares) {
      if (a === b || (a.row !== b.row && a.col !== b.col)) continue;
      for (const first of options(rack[0]!)) {
        for (const second of options(rack[1]!)) {
          consider([{ ...a, ...first }, { ...b, ...second }]);
        }
      }
    }
  }
  return best;
}

/** Play a game out using the solver, returning every position along the way. */
function selfPlay(seed: number) {
  const rng = seeded(seed);
  let state = startGame(
    [
      { guestId: "a", name: "a", score: 0, rack: [] },
      { guestId: "b", name: "b", score: 0, rack: [] },
    ],
    rng,
  );
  const positions: GameState[] = [];
  while (state.status === "active" && positions.length < 200) {
    positions.push(state);
    const me = state.players.find((p) => p.guestId === state.turnGuestId)!;
    const best = bestPlay(state.board, me.rack, state.blanks);
    const next = best
      ? playMove(state, me.guestId, best.placements, rng)
      : passMove(state, me.guestId);
    if (!next.ok) throw new Error(next.error);
    state = next.state;
  }
  return { positions, final: state };
}

describe("bestPlay", () => {
  it("opens through the center with the highest total", () => {
    const best = bestPlay(emptyBoard(), [1, 1, 2, 3, 5, 8, 9]);
    expect(best).not.toBeNull();
    expect(previewPlay(emptyBoard(), best!.placements).ok).toBe(true);
    // 1-1-2-3-5 is 12, doubled on the center star.
    expect(best!.score).toBeGreaterThanOrEqual(24);
  });

  it("returns null when nothing can be played", () => {
    const board = emptyBoard();
    board[idx(7, 7)] = 0;
    expect(bestPlay(board, [5])).toBeNull();
  });

  it("returns null for an empty rack", () => {
    expect(bestPlay(emptyBoard(), [], emptyBlanks())).toBeNull();
  });

  it("matches an exhaustive search for two-tile racks", () => {
    const { positions } = selfPlay(7);
    const sample = positions.filter((_, i) => i % 6 === 0);
    const racks = [
      [3, 8],
      [9, 0],
      [BLANK, 4],
    ];
    for (const state of sample) {
      for (const rack of racks) {
        expect(bestPlay(state.board, rack, state.blanks)?.score ?? 0).toBe(bruteForce(state, rack));
      }
    }
  });

  it("finishes whole games with only legal suggestions", () => {
    for (const seed of [1, 2, 3]) {
      expect(selfPlay(seed).final.status).toBe("finished");
    }
  });
});

describe("rankedPlays", () => {
  it("keeps a blank when a real tile scores the same", () => {
    for (const play of rankedPlays(emptyBoard(), [0, 0, 2, BLANK])) {
      if (play.score === 4) expect(play.placements.some((p) => p.blank)).toBe(false);
    }
    expect(bestPlay(emptyBoard(), [0, 0, 2, BLANK])!.score).toBe(4);
  });
});
