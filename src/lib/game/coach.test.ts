import { expect, test } from "vitest";
import { judge, turnOf } from "./bot";
import { HEADLINES, whatYouDid } from "./coach";
import { playMove, startGame } from "./move";
import { bestPlay } from "./solver";

function deal() {
  const game = startGame([
    { guestId: "you", name: "You", score: 0, rack: [] },
    { guestId: "bot", name: "Bot", score: 0, rack: [] },
  ]);
  game.players[0].rack = [7, 8];
  game.players[1].rack = [8];
  return game;
}

test("review uses the original rack and board after the bot replies", () => {
  const game = deal();
  const play = playMove(game, "you", [{ row: 7, col: 7, digit: 7 }]);
  if (!play.ok) throw Error(play.error);
  const turn = turnOf(game, "you", "play", play.state.lastMove!.placements, play.score);
  const reply = playMove(play.state, "bot", [{ row: 7, col: 8, digit: 8 }]);
  expect(reply.ok).toBe(true);
  const best = bestPlay(turn.board, turn.rack, turn.blanks);
  expect(best?.score).toBe(30);
  expect(whatYouDid(turn)).toBe("You played 7 for 14.");
  expect(HEADLINES[judge(turn.score, best)]).toBe("Missed opportunity");
  expect(turn.rack).toEqual([7, 8]);
  expect(turn.board.every((tile) => tile === null)).toBe(true);
});

test("feedback describes skipped turns and distinguishes no possible play", () => {
  const game = deal();
  expect(whatYouDid(turnOf(game, "you", "pass"))).toBe("You passed.");
  expect(whatYouDid(turnOf(game, "you", "swap"))).toBe("You swapped tiles.");
  expect(HEADLINES[judge(0, null)]).toBe("No play was possible");
});
