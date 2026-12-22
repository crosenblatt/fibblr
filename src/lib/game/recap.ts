import { emptyBlanks, emptyBoard, idx } from "./board";
import { bestPlay, type BestPlay } from "./solver";
import { BLANK, RACK_SIZE, type LastMove, type Placement } from "./types";

export type RecapTurn = {
  guestId: string;
  kind: LastMove["kind"];
  /** Held before the move. */
  rack: number[];
  placements: Placement[];
  swapped: number[];
  score: number;
};

export type RecapPlayer = {
  guestId: string;
  name: string;
  /** Includes the end-of-game leftover-tile adjustment. */
  score: number;
  finalRack: number[];
};

export type PlayerSummary = {
  guestId: string;
  bestTurn: number | null;
  plays: number;
  averagePerPlay: number;
  bingos: number;
  passes: number;
  swaps: number;
  /** Final score minus the points scored on turns. */
  adjustment: number;
  /** How many of each digit the player was dealt or drew. */
  tiles: number[];
  blanks: number;
};

export function summarize(players: RecapPlayer[], turns: RecapTurn[]): PlayerSummary[] {
  return players.map((player) => {
    const mine = turns
      .map((turn, index) => ({ ...turn, index }))
      .filter((turn) => turn.guestId === player.guestId);
    const plays = mine.filter((turn) => turn.kind === "play");
    const points = plays.reduce((sum, turn) => sum + turn.score, 0);
    const best = plays.reduce<(typeof plays)[number] | null>(
      (top, turn) => (!top || turn.score > top.score ? turn : top),
      null,
    );

    // Every tile a player ever received was played, swapped away, or is left.
    const received = [
      ...player.finalRack,
      ...mine.flatMap((turn) => turn.swapped),
      ...plays.flatMap((turn) => turn.placements.map((p) => (p.blank ? BLANK : p.digit))),
    ];
    const tiles = new Array<number>(10).fill(0);
    for (const tile of received) {
      if (tile !== BLANK) tiles[tile]!++;
    }

    return {
      guestId: player.guestId,
      bestTurn: best?.index ?? null,
      plays: plays.length,
      averagePerPlay: plays.length ? points / plays.length : 0,
      bingos: plays.filter((turn) => turn.placements.length === RACK_SIZE).length,
      passes: mine.filter((turn) => turn.kind === "pass").length,
      swaps: mine.filter((turn) => turn.kind === "swap").length,
      adjustment: player.score - points,
      tiles,
      blanks: received.filter((tile) => tile === BLANK).length,
    };
  });
}

/** The board and blanks as they stood before the given turn. */
export function boardBefore(turns: RecapTurn[], turn: number) {
  const board = emptyBoard();
  const blanks = emptyBlanks();
  for (const earlier of turns.slice(0, turn)) {
    for (const p of earlier.placements) {
      board[idx(p.row, p.col)] = p.digit;
      blanks[idx(p.row, p.col)] = Boolean(p.blank);
    }
  }
  return { board, blanks };
}

/** The best play that was available on one turn. A forfeit is not a turn. */
export function analyzeTurn(turns: RecapTurn[], turn: number): BestPlay | null {
  const current = turns[turn]!;
  if (current.kind === "forfeit") return null;
  const { board, blanks } = boardBefore(turns, turn);
  return bestPlay(board, current.rack, blanks);
}

export type Miss = { turn: number; best: BestPlay; missed: number };

export function missedOpportunities(
  turns: RecapTurn[],
  analysis: (BestPlay | null)[],
  guestId: string,
  limit = 3,
): { efficiency: number | null; misses: Miss[] } {
  let scored = 0;
  let available = 0;
  const misses: Miss[] = [];
  turns.forEach((turn, i) => {
    if (turn.guestId !== guestId || turn.kind === "forfeit") return;
    const best = analysis[i] ?? null;
    scored += turn.score;
    available += best?.score ?? 0;
    if (best && best.score > turn.score) {
      misses.push({ turn: i, best, missed: best.score - turn.score });
    }
  });
  misses.sort((a, b) => b.missed - a.missed || a.turn - b.turn);
  return {
    efficiency: available ? scored / available : null,
    misses: misses.slice(0, limit),
  };
}
