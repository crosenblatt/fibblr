import { idx, sortRackTiles, type Placement } from "../../../src/lib/game";

export type Draft = Placement & { slot: number };

// Keep the original rack slot and any digit assigned to a blank.
export function moveDraft(
  draft: Draft[],
  board: (number | null)[],
  slot: number,
  cell: { row: number; col: number } | null,
) {
  if (!cell || board[idx(cell.row, cell.col)] !== null) return draft;
  if (draft.some((p) => p.row === cell.row && p.col === cell.col)) return draft;
  return draft.map((p) => (p.slot === slot ? { ...p, ...cell } : p));
}

export type Selection = { slot: number; tappedAt?: number } | null;

export function tapDraft(
  draft: Draft[],
  tile: Draft,
  selection: Selection,
  now: number,
) {
  if (
    selection?.slot === tile.slot &&
    selection.tappedAt !== undefined &&
    now - selection.tappedAt <= 320
  ) {
    return {
      draft: draft.filter((p) => p.slot !== tile.slot),
      selection: null,
    };
  }
  return { draft, selection: { slot: tile.slot, tappedAt: now } };
}

// Draft tiles still own their rack slots, including blanks assigned a digit.
export function sortVisibleRack(rack: number[], draft: Draft[]) {
  const used = new Set(draft.map((p) => p.slot));
  const sorted = sortRackTiles(
    rack.flatMap((digit, slot) => (used.has(slot) ? [] : [{ digit }])),
  );
  let next = 0;
  return rack.map((digit, slot) =>
    used.has(slot) ? digit : sorted[next++].digit,
  );
}
