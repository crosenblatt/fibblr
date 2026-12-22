import { emptyBlanks } from "./board";
import { passMove, playMove, swapMove } from "./move";
import type { BestPlay } from "./solver";
import {
  BLANK,
  MIN_BAG_TILES_TO_SWAP,
  type EngineResult,
  type GameState,
  type Placement,
} from "./types";
import type { Rng } from "./tiles";

export type Difficulty = "easy" | "medium" | "hard";

/** The share of the best available score each difficulty aims for. */
const STRENGTH: Record<Difficulty, { min: number; max: number }> = {
  easy: { min: 0.2, max: 0.45 },
  medium: { min: 0.55, max: 0.8 },
  hard: { min: 1, max: 1 },
};

/** Pick from plays ranked highest first. Returns null if there are none. */
export function chooseBotPlay(
  ranked: BestPlay[],
  difficulty: Difficulty,
  rng: Rng = Math.random,
): BestPlay | null {
  const best = ranked[0];
  if (!best) return null;
  const { min, max } = STRENGTH[difficulty];
  const target = best.score * (min + (max - min) * rng());
  return ranked.reduce((closest, play) =>
    Math.abs(play.score - target) < Math.abs(closest.score - target) ? play : closest,
  );
}

/** Take the bot's turn: play, or swap or pass when nothing fits. */
export function botTurn(
  state: GameState,
  botId: string,
  ranked: BestPlay[],
  difficulty: Difficulty,
  rng: Rng = Math.random,
): EngineResult<{ state: GameState }> {
  const play = chooseBotPlay(ranked, difficulty, rng);
  if (play) return playMove(state, botId, play.placements, rng);

  const rack = state.players.find((p) => p.guestId === botId)?.rack ?? [];
  const spare = rack.filter((tile) => tile !== BLANK);
  const canSwap =
    spare.length > 0 &&
    state.lastSwapGuestId !== botId &&
    state.bag.length >= MIN_BAG_TILES_TO_SWAP;
  return canSwap ? swapMove(state, botId, spare, rng) : passMove(state, botId);
}

/** The position a player faced, and what they did with it. */
export type Turn = {
  board: (number | null)[];
  blanks: boolean[];
  rack: number[];
  kind: "play" | "pass" | "swap";
  placements: Placement[];
  score: number;
};

export function turnOf(
  state: GameState,
  guestId: string,
  kind: Turn["kind"],
  placements: Placement[] = [],
  score = 0,
): Turn {
  return {
    board: state.board,
    blanks: state.blanks ?? emptyBlanks(),
    rack: state.players.find((p) => p.guestId === guestId)?.rack ?? [],
    kind,
    placements,
    score,
  };
}

export type Verdict = "best" | "great" | "good" | "missed" | "none";

/** How a turn compares with the highest score that was available. */
export function judge(score: number, best: BestPlay | null): Verdict {
  if (!best) return "none";
  if (score >= best.score) return "best";
  if (score >= best.score * 0.8) return "great";
  if (score >= best.score * 0.5) return "good";
  return "missed";
}
