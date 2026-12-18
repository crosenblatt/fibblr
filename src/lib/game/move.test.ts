import { describe, expect, it } from "vitest";
import { emptyBoard, idx } from "./board";
import { explainPlay, playMove, previewPlay, startGame, passMove, swapMove, forfeitMove } from "./move";
import type { GameState, Placement, PlayerState } from "./types";
import { BLANK, BINGO_BONUS } from "./types";

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function players(): PlayerState[] {
  return [
    { guestId: "a", name: "Ada", score: 0, rack: [] },
    { guestId: "b", name: "Bob", score: 0, rack: [] },
  ];
}

function place(digits: number[], startCol: number, row = 7): Placement[] {
  return digits.map((digit, i) => ({ row, col: startCol + i, digit }));
}

function withRack(state: GameState, guestId: string, rack: number[]): GameState {
  return {
    ...state,
    players: state.players.map((p) => (p.guestId === guestId ? { ...p, rack } : p)),
  };
}

describe("previewPlay", () => {
  it("requires the opening play to cover center and allows a legal 2-tile start", () => {
    const board = emptyBoard();
    expect(previewPlay(board, place([1, 1], 7)).ok).toBe(false);
    expect(previewPlay(board, place([1, 0], 8)).ok).toBe(false);
    expect(previewPlay(board, place([1, 0], 7)).ok).toBe(true);
    expect(previewPlay(board, place([1, 1, 2], 6)).ok).toBe(true);
  });

  it("accepts 1-1-2-3-5-8-3 through the center", () => {
    const result = previewPlay(emptyBoard(), place([1, 1, 2, 3, 5, 8, 3], 4));
    expect(result.ok).toBe(true);
  });

  it("accepts wraparound 8-3-1", () => {
    const result = previewPlay(emptyBoard(), place([8, 3, 1], 6));
    expect(result.ok).toBe(true);
  });

  it("rejects a non-fib opening", () => {
    const result = previewPlay(emptyBoard(), place([1, 1, 3], 6));
    expect(result.ok).toBe(false);
  });

  it("scores a one-tile opening on the center star", () => {
    const result = previewPlay(emptyBoard(), [{ row: 7, col: 7, digit: 5 }]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      // Face value 5, center is a double-word square.
      expect(result.score).toBe(10);
    }
  });

  it("scores a blank one-tile opening as 0", () => {
    const result = previewPlay(emptyBoard(), [
      { row: 7, col: 7, digit: 8, blank: true },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.score).toBe(0);
  });

  it("explains a one-tile center opening as a doubled sequence", () => {
    const explained = explainPlay(emptyBoard(), [{ row: 7, col: 7, digit: 3 }]);
    expect(explained).not.toBeNull();
    expect(explained!.total).toBe(6);
    expect(explained!.lines).toHaveLength(1);
    expect(explained!.lines[0]!.sum).toBe(3);
    expect(explained!.lines[0]!.wordMult).toBe(2);
    expect(explained!.lines[0]!.wordPremiums[0]?.label).toBe("2X");
  });

  it("explains an extension without reusing the center double", () => {
    const first = previewPlay(emptyBoard(), place([1, 1, 2], 6));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const explained = explainPlay(first.board, [{ row: 7, col: 9, digit: 3 }], first.blanks);
    expect(explained).not.toBeNull();
    expect(explained!.total).toBe(7);
    expect(explained!.lines[0]!.digits).toEqual([1, 1, 2, 3]);
    expect(explained!.lines[0]!.wordMult).toBe(1);
  });

  it("doubles the word on the center star", () => {
    const result = previewPlay(emptyBoard(), place([1, 1, 2], 6));
    expect(result.ok).toBe(true);
    if (result.ok) {
      // 1+1+2 = 4, center is DW on the middle 1
      expect(result.score).toBe(8);
    }
  });

  it("adds a 100-point bingo bonus for a 7-tile play", () => {
    const result = previewPlay(emptyBoard(), place([1, 1, 2, 3, 5, 8, 3], 4));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.score).toBeGreaterThanOrEqual(BINGO_BONUS);
      expect(result.score - BINGO_BONUS).toBeLessThan(BINGO_BONUS);
    }
  });

  it("requires later plays to connect", () => {
    const first = previewPlay(emptyBoard(), place([1, 1, 2], 6));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const disconnected = previewPlay(first.board, [
      { row: 0, col: 0, digit: 4 },
      { row: 0, col: 1, digit: 4 },
      { row: 0, col: 2, digit: 8 },
    ]);
    expect(disconnected.ok).toBe(false);
  });

  it("scores a 2-tile line when digits differ by 1", () => {
    const first = previewPlay(emptyBoard(), place([1, 1, 2], 6));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const hook = previewPlay(first.board, [{ row: 8, col: 8, digit: 1 }]);
    expect(hook.ok).toBe(true);
    if (hook.ok) expect(hook.score).toBeGreaterThan(0);
  });

  it("scores a 2-tile wrap of 9 and 0", () => {
    const first = previewPlay(emptyBoard(), place([0, 1, 1], 6));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const hook = previewPlay(first.board, [{ row: 8, col: 6, digit: 9 }]);
    expect(hook.ok).toBe(true);
    if (hook.ok) expect(hook.score).toBeGreaterThan(0);
  });

  it("rejects a 2-tile line that is a double or farther than 1", () => {
    const first = previewPlay(emptyBoard(), place([1, 1, 2], 6));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const same = previewPlay(first.board, [{ row: 8, col: 6, digit: 1 }]);
    expect(same.ok).toBe(false);
    const far = previewPlay(first.board, [{ row: 8, col: 8, digit: 9 }]);
    expect(far.ok).toBe(false);
  });

  it("does not reapply the center double when extending the opening word", () => {
    const first = previewPlay(emptyBoard(), place([1, 1, 2], 6));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.score).toBe(8);
    const extend = previewPlay(first.board, [{ row: 7, col: 9, digit: 3 }]);
    expect(extend.ok).toBe(true);
    if (extend.ok) {
      // 1+1+2+3 = 7; the star was already used.
      expect(extend.score).toBe(7);
    }
  });

  it("scores a blank as 0 while still using its assigned digit in the sequence", () => {
    const result = previewPlay(emptyBoard(), [
      { row: 7, col: 6, digit: 1 },
      { row: 7, col: 7, digit: 1, blank: true },
      { row: 7, col: 8, digit: 2 },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      // Face values 1+0+2 = 3, center DW still doubles the word → 6
      expect(result.score).toBe(6);
    }
  });
});

describe("playMove", () => {
  it("consumes rack tiles, scores, and passes the turn", () => {
    let state = startGame(players(), seeded());
    state = withRack(state, "a", [1, 1, 2, 4, 5, 6, 7]);
    const result = playMove(state, "a", place([1, 1, 2], 6), seeded(2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.turnGuestId).toBe("b");
    expect(result.state.players[0]!.score).toBe(8);
    expect(result.state.board[idx(7, 7)]).toBe(1);
    expect(result.state.players[0]!.rack).toHaveLength(7);
    expect(result.state.lastMove?.placements.map((p) => p.digit)).toEqual([
      1, 1, 2,
    ]);
  });

  it("stores last-move tiles in board order, not click order", () => {
    let state = startGame(players(), seeded());
    state = withRack(state, "a", [2, 1, 1, 4, 5, 6, 7]);
    const result = playMove(
      state,
      "a",
      [
        { row: 7, col: 8, digit: 2 },
        { row: 7, col: 6, digit: 1 },
        { row: 7, col: 7, digit: 1 },
      ],
      seeded(2),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.lastMove?.placements.map((p) => p.digit)).toEqual([
      1, 1, 2,
    ]);
  });

  it("rejects playing tiles that are not on the rack", () => {
    const state = withRack(startGame(players(), seeded()), "a", [9, 9, 9, 9, 9, 9, 9]);
    const result = playMove(state, "a", place([1, 1, 2], 6), seeded());
    expect(result.ok).toBe(false);
  });

  it("consumes a blank from the rack when playing an assigned wildcard", () => {
    let state = withRack(startGame(players(), seeded()), "a", [1, BLANK, 2, 4, 5, 6, 7]);
    const result = playMove(
      state,
      "a",
      [
        { row: 7, col: 6, digit: 1 },
        { row: 7, col: 7, digit: 1, blank: true },
        { row: 7, col: 8, digit: 2 },
      ],
      seeded(2),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.blanks[idx(7, 7)]).toBe(true);
    expect(result.state.players[0]!.rack.includes(BLANK)).toBe(false);
    expect(result.state.players[0]!.score).toBe(6);
  });

  it("awards the opponent's leftover rack to the player who goes out", () => {
    let state = startGame(players(), seeded());
    state = {
      ...state,
      bag: [],
      players: [
        { guestId: "a", name: "Ada", score: 20, rack: [1, 1, 2] },
        { guestId: "b", name: "Bob", score: 18, rack: [4, 5] },
      ],
    };
    const result = playMove(state, "a", place([1, 1, 2], 6), seeded(2));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe("finished");
    // Opening score 8 + leftover 9
    expect(result.state.players[0]!.score).toBe(20 + 8 + 9);
    expect(result.state.players[1]!.score).toBe(18 - 9);
    expect(result.state.winnerGuestId).toBe("a");
  });
});

describe("pass and swap", () => {
  it("ends the game after three consecutive non-scoring turns", () => {
    let state = withRack(startGame(players(), seeded()), "a", [5]);
    state = withRack(state, "b", [3]);
    const p1 = passMove(state, "a");
    expect(p1.ok).toBe(true);
    if (!p1.ok) return;
    const p2 = passMove(p1.state, "b");
    expect(p2.ok).toBe(true);
    if (!p2.ok) return;
    expect(p2.state.status).toBe("active");
    const p3 = passMove(p2.state, "a");
    expect(p3.ok).toBe(true);
    if (!p3.ok) return;
    expect(p3.state.status).toBe("finished");
    expect(p3.state.players[0]!.score).toBe(-5);
    expect(p3.state.players[1]!.score).toBe(-3);
    // After rack penalty Ada is lower; before penalty both 0 so Player 2 (b) wins on full tiebreak path for scores -5 vs -3, b wins on score.
    expect(p3.state.winnerGuestId).toBe("b");
  });

  it("breaks a final score tie using pre-penalty scores, then Player 2", () => {
    let state = startGame(players(), seeded());
    state = {
      ...state,
      players: [
        { guestId: "a", name: "Ada", score: 10, rack: [2] },
        { guestId: "b", name: "Bob", score: 10, rack: [2] },
      ],
    };
    const p1 = passMove(state, "a");
    if (!p1.ok) return;
    const p2 = passMove(p1.state, "b");
    if (!p2.ok) return;
    const p3 = passMove(p2.state, "a");
    expect(p3.ok).toBe(true);
    if (!p3.ok) return;
    expect(p3.state.players[0]!.score).toBe(8);
    expect(p3.state.players[1]!.score).toBe(8);
    expect(p3.state.winnerGuestId).toBe("b");
  });

  it("swaps selected tiles when the bag has more than 7", () => {
    let state = startGame(players(), seeded());
    state = withRack(state, "a", [0, 1, 2, 3, 4, 5, 6]);
    const result = swapMove(state, "a", [0, 1], seeded(3));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.players[0]!.rack).toHaveLength(7);
    expect(result.state.turnGuestId).toBe("b");
    expect(result.state.lastSwapGuestId).toBe("a");
    expect(result.state.consecutivePasses).toBe(1);
  });

  it("rejects a second consecutive swap by the same player", () => {
    let state = startGame(players(), seeded());
    state = withRack(state, "a", [0, 1, 2, 3, 4, 5, 6]);
    const first = swapMove(state, "a", [0], seeded(3));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const pass = passMove(first.state, "b");
    expect(pass.ok).toBe(true);
    if (!pass.ok) return;
    const again = swapMove(
      withRack(pass.state, "a", [0, 1, 2, 3, 4, 5, 6]),
      "a",
      [1],
      seeded(4),
    );
    expect(again.ok).toBe(false);
  });

  it("rejects swaps when 7 or fewer tiles remain in the bag", () => {
    let state = startGame(players(), seeded());
    state = {
      ...withRack(state, "a", [0, 1, 2, 3, 4, 5, 6]),
      bag: [1, 2, 3, 4, 5, 6, 7],
    };
    const result = swapMove(state, "a", [0], seeded(3));
    expect(result.ok).toBe(false);
  });
});

describe("forfeit", () => {
  it("ends the game and awards the opponent the win", () => {
    const state = startGame(players(), seeded());
    const result = forfeitMove(state, "a");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.status).toBe("finished");
    expect(result.state.winnerGuestId).toBe("b");
    expect(result.state.lastMove?.kind).toBe("forfeit");
  });

  it("allows forfeiting when it is not your turn", () => {
    const started = startGame(players(), seeded());
    const result = forfeitMove(started, "b");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.winnerGuestId).toBe("a");
  });

  it("rejects a forfeit from someone not in the game", () => {
    const result = forfeitMove(startGame(players(), seeded()), "z");
    expect(result.ok).toBe(false);
  });
});
