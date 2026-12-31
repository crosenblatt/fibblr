import {
  explainPlay,
  type GameState,
  type LastMove,
  type ScoreLineExplain,
} from "../../../src/lib/game";

// Score against the board before the turn, while newly covered premiums apply.
export function scoreEntry(before: GameState, move: LastMove) {
  return {
    ...move,
    breakdown:
      move.kind === "play"
        ? explainPlay(before.board, move.placements, before.blanks)
        : null,
  };
}

export type ScoreEntry = ReturnType<typeof scoreEntry>;

export function playerHistory(history: ScoreEntry[], guestId: string) {
  let total = 0;
  const turns = history.flatMap((entry, i) => {
    if (entry.guestId !== guestId) return [];
    total += entry.score;
    return [{ entry, turn: i + 1, total }];
  });
  return { turns: turns.reverse(), total };
}

export function lineFormula(line: ScoreLineExplain) {
  const terms = line.tiles
    .map((tile) => {
      const face = tile.blank ? "0 (blank)" : String(tile.face);
      return tile.premium
        ? face + " × " + tile.letterMult + " (" + tile.premium + ")"
        : face;
    })
    .join(" + ");
  const multipliers = line.wordPremiums.map((p) => p.label[0]);
  return (
    (multipliers.length
      ? "(" + terms + ") × " + multipliers.join(" × ")
      : terms) +
    " = " +
    line.score
  );
}
