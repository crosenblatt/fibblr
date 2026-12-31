import { expect, test } from "vitest";
import { emptyBoard, idx, previewPlay } from "../../../src/lib/game";
import { moveDraft, sortVisibleRack, tapDraft } from "./draft";

const draft = [
  { row: 7, col: 7, digit: 7, slot: 0 },
  { row: 7, col: 8, digit: 8, slot: 3, blank: true },
];

test("moving a blank keeps its assigned digit and rack identity", () => {
  const board = emptyBoard();
  const next = moveDraft(draft, board, 3, { row: 6, col: 7 });
  expect(next).toEqual([draft[0], { ...draft[1], row: 6, col: 7 }]);
  expect(previewPlay(board, next)).toMatchObject({ ok: true, score: 14 });
  expect(draft[1].row).toBe(7);
});

test("drops off the board or on occupied squares leave the draft intact", () => {
  const board = emptyBoard();
  board[idx(7, 6)] = 4;
  for (const cell of [
    null,
    { row: 7, col: 6 },
    { row: 7, col: 7 },
    { row: 7, col: 8 },
  ]) {
    expect(moveDraft(draft, board, 3, cell)).toBe(draft);
  }
});

test("sort keeps draft slots reserved and puts visible blanks last", () => {
  const rack = [7, 8, -1, -1, 2, 0, 2];
  expect(sortVisibleRack(rack, draft)).toEqual([7, 0, 2, -1, 2, 8, -1]);
  expect(sortVisibleRack(rack, [])).toEqual([0, 2, 2, 7, 8, -1, -1]);
});

test("one tap selects a draft tile for moving, even after a pause", () => {
  const first = tapDraft(draft, draft[0], null, 1000);
  expect(first.draft).toBe(draft);
  const later = tapDraft(draft, draft[0], first.selection, 1800);
  expect(later.draft).toBe(draft);
  const moved = moveDraft(later.draft, emptyBoard(), later.selection!.slot, {
    row: 7,
    col: 9,
  });
  expect(moved[0]).toEqual({ ...draft[0], col: 9 });
});

test("only two quick taps on the same tile recall it", () => {
  const first = tapDraft(draft, draft[0], null, 1000);
  const second = tapDraft(draft, draft[1], first.selection, 1100);
  expect(second.draft).toBe(draft);
  const recalled = tapDraft(draft, draft[1], second.selection, 1300);
  expect(recalled).toEqual({ draft: [draft[0]], selection: null });
});
