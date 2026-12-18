export const BOARD_SIZE = 15;
export const CENTER = 7;
export const RACK_SIZE = 7;
export const BLANK = -1;
export const BLANK_COUNT = 2;
export const BINGO_BONUS = 100;
/** Consecutive non-scoring turns (passes/swaps) that end the game. */
export const CONSECUTIVE_NON_SCORING_LIMIT = 3;
/** Swaps are forbidden when the bag has this many tiles or fewer. */
export const MIN_BAG_TILES_TO_SWAP = 8;

/** Official Yushino tile counts (excluding blanks). */
export const BAG_COUNTS: readonly number[] = [
  10, // 0
  14, // 1
  14, // 2
  14, // 3
  8, // 4
  8, // 5
  8, // 6
  6, // 7
  6, // 8
  6, // 9
];

export type Premium = "none" | "dl" | "tl" | "dw" | "tw" | "center";
export type RoomStatus = "lobby" | "active" | "finished" | "expired";

export type Placement = {
  row: number;
  col: number;
  digit: number;
  blank?: boolean;
};

export type PlayerState = {
  guestId: string;
  name: string;
  score: number;
  rack: number[];
};

export type LastMove = {
  guestId: string;
  kind: "play" | "pass" | "swap" | "forfeit";
  placements: Placement[];
  score: number;
};

export type GameState = {
  board: (number | null)[];
  blanks: boolean[];
  bag: number[];
  players: PlayerState[];
  turnGuestId: string | null;
  consecutivePasses: number;
  /** Set when a player swaps; that player must play or pass on their next turn. */
  lastSwapGuestId: string | null;
  status: RoomStatus;
  winnerGuestId: string | null;
  lastMove: LastMove | null;
};

export type Line = {
  cells: { row: number; col: number; digit: number }[];
  score: number;
};

export type ScoreTileExplain = {
  row: number;
  col: number;
  digit: number;
  blank: boolean;
  face: number;
  letterMult: 1 | 2 | 3;
  value: number;
  premium: "2L" | "3L" | null;
};

export type ScoreLineExplain = {
  digits: number[];
  tiles: ScoreTileExplain[];
  sum: number;
  wordMult: number;
  wordPremiums: { row: number; col: number; label: "2X" | "3X" }[];
  score: number;
};

export type ScoreBreakdown = {
  lines: ScoreLineExplain[];
  bingo: number;
  total: number;
};

export type PlayResult = {
  state: GameState;
  score: number;
  lines: Line[];
};

export type EngineError = { ok: false; error: string };
export type EngineOk<T> = { ok: true } & T;
export type EngineResult<T> = EngineOk<T> | EngineError;
