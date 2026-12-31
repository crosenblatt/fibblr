import { BAG_COUNTS, BLANK_COUNT } from "./types";

export const GAME_RULES =
  "Play on a 15×15 Scrabble board with digits 0–9. A legal word is a Fibonacci sequence of 3 or more tiles, wrapping with modulo 10. A two-tile play is legal if the digits differ by exactly 1 (9 and 0 wrap). Two blank tiles are wild (pick a digit when you play them; they score 0).";

export const TILE_COUNTS = [
  ...BAG_COUNTS.map((count, digit) => ({ label: String(digit), count })),
  { label: "Blank", count: BLANK_COUNT },
];

const total = TILE_COUNTS.reduce((sum, tile) => sum + tile.count, 0);
export const BAG_DESCRIPTION = `The bag starts with ${total} tiles:`;
