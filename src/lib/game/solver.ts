import { emptyBlanks, getDigit, idx } from "./board";
import { previewPlay } from "./move";
import { BLANK, BOARD_SIZE, CENTER, type Placement } from "./types";

export type BestPlay = { score: number; placements: Placement[] };

/**
 * Every sequence of a given length that is legal on its own. A Fibonacci word is
 * fixed by its first two digits, so there are never more than 100 per length.
 */
const WORDS: number[][][] = Array.from({ length: BOARD_SIZE + 1 }, (_, length) => {
  if (length === 0) return [];
  if (length === 1) return Array.from({ length: 10 }, (_, d) => [d]);
  const words: number[][] = [];
  for (let n = 0; n < 100; n++) {
    const word = [Math.floor(n / 10), n % 10];
    const gap = Math.abs(word[0]! - word[1]!);
    if (length === 2 && gap !== 1 && gap !== 9) continue;
    while (word.length < length) {
      word.push((word[word.length - 1]! + word[word.length - 2]!) % 10);
    }
    words.push(word);
  }
  return words;
});

function blanksUsed(placements: Placement[]): number {
  return placements.filter((p) => p.blank).length;
}

/** The highest-scoring legal play for a rack. Returns null if no play is possible. */
export function bestPlay(
  board: (number | null)[],
  rack: number[],
  blanks: boolean[] = emptyBlanks(),
): BestPlay | null {
  return rankedPlays(board, rack, blanks)[0] ?? null;
}

/**
 * One legal play for every score the rack can reach, highest first, found by
 * trying every word in every stretch of every row and column.
 */
export function rankedPlays(
  board: (number | null)[],
  rack: number[],
  blanks: boolean[] = emptyBlanks(),
): BestPlay[] {
  const firstMove = board.every((cell) => cell === null);
  const counts = new Array<number>(10).fill(0);
  let jokers = 0;
  for (const tile of rack) {
    if (tile === BLANK) jokers++;
    else counts[tile]!++;
  }
  const byScore = new Map<number, BestPlay>();

  function consider(placements: Placement[]) {
    const result = previewPlay(board, placements, blanks);
    if (!result.ok) return;
    const kept = byScore.get(result.score);
    // For the same points, never spend a blank that could be kept.
    if (!kept || blanksUsed(placements) < blanksUsed(kept.placements)) {
      byScore.set(result.score, {
        score: result.score,
        placements: placements.map((p) => ({ ...p })),
      });
    }
  }

  /** Fill the empty squares of a word, using a real tile or a blank for each. */
  function fill(gaps: Placement[], at: number, placed: Placement[]) {
    const gap = gaps[at];
    if (!gap) {
      consider(placed);
      return;
    }
    if (counts[gap.digit]! > 0) {
      counts[gap.digit]!--;
      placed.push(gap);
      fill(gaps, at + 1, placed);
      placed.pop();
      counts[gap.digit]!++;
    }
    // Tried even when a real tile is available: which square gets the blank
    // changes the score.
    if (jokers > 0) {
      jokers--;
      placed.push({ ...gap, blank: true });
      fill(gaps, at + 1, placed);
      placed.pop();
      jokers++;
    }
  }

  function occupied(row: number, col: number) {
    return getDigit(board, row, col) !== null;
  }

  for (const [dRow, dCol] of [
    [0, 1],
    [1, 0],
  ] as const) {
    for (let line = 0; line < BOARD_SIZE; line++) {
      for (let start = 0; start < BOARD_SIZE; start++) {
        const row0 = dRow ? start : line;
        const col0 = dCol ? start : line;
        // A word cannot start right after a tile.
        if (occupied(row0 - dRow, col0 - dCol)) continue;
        const empty: { row: number; col: number; offset: number }[] = [];
        const fixed: { digit: number; offset: number }[] = [];
        let connects = false;
        for (let length = 1; start + length <= BOARD_SIZE; length++) {
          const offset = length - 1;
          const row = row0 + dRow * offset;
          const col = col0 + dCol * offset;
          const digit = board[idx(row, col)] ?? null;
          if (digit === null) {
            empty.push({ row, col, offset });
            connects ||= firstMove
              ? row === CENTER && col === CENTER
              : occupied(row - 1, col) ||
                occupied(row + 1, col) ||
                occupied(row, col - 1) ||
                occupied(row, col + 1);
          } else {
            fixed.push({ digit, offset });
            connects = true;
          }
          if (empty.length > rack.length) break;
          // Nor can it end right before one.
          if (occupied(row + dRow, col + dCol)) continue;
          if (empty.length === 0 || !connects) continue;
          for (const word of WORDS[length]!) {
            if (fixed.some((f) => word[f.offset] !== f.digit)) continue;
            fill(
              empty.map((e) => ({ row: e.row, col: e.col, digit: word[e.offset]! })),
              0,
              [],
            );
          }
        }
      }
    }
  }
  return [...byScore.values()].sort((a, b) => b.score - a.score);
}
