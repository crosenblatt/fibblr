import { expect, test } from "vitest";
import { BLANK, playMove, startGame } from "../../../src/lib/game";
import { deriveTileOwners } from "../../../src/lib/game/standings";
import { lineFormula, playerHistory, scoreEntry } from "./scores";

function opening() {
  const game = startGame([
    { guestId: "you", name: "You", score: 0, rack: [] },
    { guestId: "bot", name: "Bot", score: 0, rack: [] },
  ]);
  game.players[0].rack = [6, BLANK];
  game.players[1].rack = [3];
  const first = playMove(game, "you", [
    { row: 7, col: 7, digit: 6 },
    { row: 7, col: 8, digit: 7, blank: true },
  ]);
  if (!first.ok) throw Error(first.error);
  const second = playMove(first.state, "bot", [{ row: 7, col: 9, digit: 3 }]);
  if (!second.ok) throw Error(second.error);
  return [
    scoreEntry(game, first.state.lastMove!),
    scoreEntry(first.state, second.state.lastMove!),
  ];
}

test("extending a line preserves the original player's tiles, including blanks", () => {
  const owners = deriveTileOwners(opening());
  expect([...owners]).toEqual([
    ["7,7", "you"],
    ["7,8", "you"],
    ["7,9", "bot"],
  ]);
});

test("history applies the center multiplier once and retains blank values on later turns", () => {
  const [first, second] = opening();
  expect(lineFormula(first.breakdown!.lines[0])).toBe(
    "(6 + 0 (blank)) × 2 = 12",
  );
  expect(lineFormula(second.breakdown!.lines[0])).toBe("6 + 0 (blank) + 3 = 9");
  expect(second.breakdown!.total).toBe(second.score);
});

test("history separates players and preserves turn numbers and running totals", () => {
  const history = opening();
  history.push({
    guestId: "you",
    kind: "pass",
    score: 0,
    placements: [],
    breakdown: null,
  });
  history.push({
    guestId: "bot",
    kind: "swap",
    score: 0,
    placements: [],
    breakdown: null,
  });
  expect(playerHistory(history, "you")).toMatchObject({
    turns: [
      { turn: 3, total: 12 },
      { turn: 1, total: 12 },
    ],
    total: 12,
  });
  expect(playerHistory(history, "bot")).toMatchObject({
    turns: [
      { turn: 4, total: 9 },
      { turn: 2, total: 9 },
    ],
    total: 9,
  });
  expect(playerHistory([], "you")).toEqual({ turns: [], total: 0 });
});
