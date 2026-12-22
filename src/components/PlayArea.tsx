"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Board, type CellBadge } from "@/components/Board";
import { Rack } from "@/components/Rack";
import { ScoreHistory, type PreviousGame } from "@/components/ScoreHistory";
import { Scoreboard } from "@/components/Scoreboard";
import { TileCounts } from "@/components/TileCounts";
import type { TileDrag } from "@/lib/drag";
import { idx, isBlankTile, previewPlay, shuffle, sortRackTiles, type Placement } from "@/lib/game";
import {
  deriveTileOwners,
  placementDigits,
  statusText,
  toneFor,
  type HistoryMove,
  type Tone,
} from "@/lib/game/standings";

/** What the play area needs to draw a game, whether it lives on the server or in the browser. */
export type PlayRoom = {
  status: string;
  board: (number | null)[];
  blanks: boolean[];
  bagCount: number;
  turnGuestId: string | null;
  lastSwapGuestId: string | null;
  winnerGuestId: string | null;
  lastMove: HistoryMove | null;
  history: (HistoryMove & { name: string; at: number })[];
  previousGame: PreviousGame | null;
  you: { rack: number[] } | null;
  players: {
    guestId: string;
    name: string;
    score: number;
    rackCount: number;
    isYou?: boolean;
  }[];
};

/** Each action throws with a message for the player if the move is rejected. */
export type PlayActions = {
  submit: (placements: Placement[]) => unknown;
  pass: () => unknown;
  swap: (digits: number[]) => unknown;
  forfeit: () => unknown;
};

type Pending = Placement & { rackIndex: number };

export function PlayArea({
  guestId,
  room,
  actions,
  error,
  setError,
  autoSortTiles,
  notice,
  aside,
}: {
  guestId: string;
  room: PlayRoom;
  actions: PlayActions;
  error: string | null;
  setError: (value: string | null) => void;
  autoSortTiles: boolean;
  /** Shown above the board. */
  notice?: ReactNode;
  /** Shown under the move log. */
  aside?: ReactNode;
}) {
  const [pending, setPending] = useState<Pending[]>([]);
  const [selectedRack, setSelectedRack] = useState<number | null>(null);
  const [selectedPending, setSelectedPending] = useState<{
    row: number;
    col: number;
  } | null>(null);
  const [swapSelected, setSwapSelected] = useState<Set<number>>(new Set());
  const [swapMode, setSwapMode] = useState(false);
  const [rackOrder, setRackOrder] = useState<number[]>([]);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [assignBlank, setAssignBlank] = useState<{
    row: number;
    col: number;
    rackIndex: number;
  } | null>(null);

  const you = room.you ?? null;
  const isPlayer = Boolean(you);
  const yourTurn = room.status === "active" && room.turnGuestId === guestId;
  const canPlan = isPlayer && room.status === "active" && !swapMode;
  const usedRack = new Set(pending.map((p) => p.rackIndex));
  const rackSignature = you?.rack.join(",") ?? "";
  const boardSignature = room.board.map((digit) => digit ?? ".").join(",");
  const actionKey = `${room.status}:${room.lastMove?.guestId ?? ""}:${room.lastMove?.kind ?? ""}:${room.lastMove?.score ?? 0}:${boardSignature}`;

  const autoSortedOnLoad = useRef(false);

  useEffect(() => {
    const rack = you?.rack ?? [];
    const n = rack.length;
    setRackOrder((prev) => {
      const valid = prev.filter((i) => i < n);
      const missing = Array.from({ length: n }, (_, i) => i).filter((i) => !valid.includes(i));
      const next = [...valid, ...missing];
      if (!autoSortTiles || autoSortedOnLoad.current || n === 0) return next;
      autoSortedOnLoad.current = true;
      return sortRackTiles(rack.map((digit, index) => ({ index, digit }))).map(
        (tile) => tile.index,
      );
    });
  }, [autoSortTiles, rackSignature, you?.rack]);

  const boardHadTiles = useRef(room.board.some((digit) => digit !== null));
  const prevActionKey = useRef<string | null>(null);

  useEffect(() => {
    const previous = prevActionKey.current;
    const actionChanged = previous !== actionKey;
    prevActionKey.current = actionKey;

    if (actionChanged) {
      setAssignBlank(null);
      setSelectedRack(null);
      setSelectedPending(null);
      setSwapMode(false);
      setSwapSelected(new Set());
      setConfirmForfeit(false);
      setError(null);
    }

    const lastMove = room.lastMove;
    const boardEmpty = room.board.every((digit) => digit === null);
    const rematchReset = boardHadTiles.current && boardEmpty && !lastMove;
    boardHadTiles.current = !boardEmpty;

    // Keep an off-turn plan while waiting, and after the opponent moves if the
    // tiles still fit. Drop it after your own action, a rematch, or game end.
    if (room.status !== "active" || rematchReset) {
      setPending([]);
      return;
    }
    if (actionChanged && previous !== null && lastMove?.guestId === guestId) {
      setPending([]);
      return;
    }
    setPending((current) =>
      current.filter((tile) => {
        if (room.board[idx(tile.row, tile.col)] !== null) return false;
        const rackDigit = you?.rack[tile.rackIndex];
        if (rackDigit === undefined) return false;
        return tile.blank ? isBlankTile(rackDigit) : rackDigit === tile.digit;
      }),
    );
  }, [actionKey, guestId, rackSignature, room.board, room.lastMove, room.status, setError, you?.rack]);

  const rackTiles = useMemo(() => {
    const remaining =
      you?.rack
        .map((digit, index) => ({ index, digit }))
        .filter((tile) => !usedRack.has(tile.index)) ?? [];
    const byIndex = new Map(remaining.map((tile) => [tile.index, tile]));
    const ordered = rackOrder
      .map((index) => byIndex.get(index))
      .filter((tile): tile is { index: number; digit: number } => tile !== undefined);
    for (const tile of remaining) {
      if (!ordered.some((t) => t.index === tile.index)) ordered.push(tile);
    }
    return ordered;
  }, [you?.rack, usedRack, rackOrder]);

  const preview = useMemo(() => {
    if (pending.length === 0) return null;
    return previewPlay(
      room.board,
      pending.map(({ row, col, digit, blank }) => ({ row, col, digit, blank })),
      room.blanks,
    );
  }, [room.board, room.blanks, pending]);

  function toggleRack(index: number) {
    if (!canPlan && !swapMode) return;
    if (swapMode) {
      if (!yourTurn) return;
      setSwapSelected((prev) => {
        const next = new Set(prev);
        if (next.has(index)) next.delete(index);
        else next.add(index);
        return next;
      });
      return;
    }
    setSelectedPending(null);
    setSelectedRack((current) => (current === index ? null : index));
  }

  function onPendingClick(row: number, col: number) {
    if (!canPlan) return;
    if (
      selectedPending &&
      selectedPending.row === row &&
      selectedPending.col === col
    ) {
      removePending(row, col);
      setSelectedPending(null);
      return;
    }
    setSelectedRack(null);
    setSelectedPending({ row, col });
  }

  function movePending(
    fromRow: number,
    fromCol: number,
    toRow: number,
    toCol: number,
  ) {
    if (fromRow === toRow && fromCol === toCol) return;
    if (room.board[idx(toRow, toCol)] !== null) return;
    setPending((current) =>
      current.map((p) => {
        if (p.row === fromRow && p.col === fromCol) {
          return { ...p, row: toRow, col: toCol };
        }
        if (p.row === toRow && p.col === toCol) {
          return { ...p, row: fromRow, col: fromCol };
        }
        return p;
      }),
    );
    setError(null);
  }

  function placeTile(row: number, col: number, rackIndex: number, assigned?: number) {
    if (!canPlan || !you) return;
    if (room.board[idx(row, col)] !== null) return;
    const rackDigit = you.rack[rackIndex];
    if (rackDigit === undefined) return;
    if (pending.some((p) => p.rackIndex === rackIndex || (p.row === row && p.col === col))) {
      return;
    }
    if (isBlankTile(rackDigit) && assigned === undefined) {
      setAssignBlank({ row, col, rackIndex });
      setSelectedRack(null);
      return;
    }
    const digit = assigned ?? rackDigit;
    setPending((current) => [
      ...current,
      { row, col, digit, rackIndex, blank: isBlankTile(rackDigit) },
    ]);
    setSelectedRack(null);
    setAssignBlank(null);
    setError(null);
  }

  function placeOnBoard(row: number, col: number) {
    if (selectedPending) {
      movePending(
        selectedPending.row,
        selectedPending.col,
        row,
        col,
      );
      setSelectedPending(null);
      return;
    }
    if (selectedRack === null) return;
    placeTile(row, col, selectedRack);
  }

  function dropOnBoard(row: number, col: number, payload: TileDrag) {
    if (!canPlan || !you) return;
    if (room.board[idx(row, col)] !== null) return;
    setSelectedPending(null);
    if (payload.source === "pending") {
      if (payload.fromRow === row && payload.fromCol === col) return;
      setPending((current) =>
        current.map((p) => {
          if (p.row === payload.fromRow && p.col === payload.fromCol) {
            return { ...p, row, col };
          }
          if (p.row === row && p.col === col) {
            return { ...p, row: payload.fromRow, col: payload.fromCol };
          }
          return p;
        }),
      );
      setError(null);
      return;
    }
    const rackDigit = you.rack[payload.rackIndex];
    if (isBlankTile(rackDigit ?? payload.digit)) {
      setAssignBlank({ row, col, rackIndex: payload.rackIndex });
      setPending((current) =>
        current.filter(
          (p) => p.rackIndex !== payload.rackIndex && !(p.row === row && p.col === col),
        ),
      );
      setSelectedRack(null);
      setError(null);
      return;
    }
    setPending((current) => {
      const next = current.filter(
        (p) => p.rackIndex !== payload.rackIndex && !(p.row === row && p.col === col),
      );
      return [
        ...next,
        {
          row,
          col,
          digit: payload.digit,
          rackIndex: payload.rackIndex,
          blank: payload.blank,
        },
      ];
    });
    setSelectedRack(null);
    setError(null);
  }

  function reorderRack(fromIndex: number, beforeIndex: number | null) {
    if (fromIndex === beforeIndex) return;
    setRackOrder((current) => {
      const without = current.filter((i) => i !== fromIndex);
      if (beforeIndex === null) return [...without, fromIndex];
      const at = without.indexOf(beforeIndex);
      if (at < 0) return [...without, fromIndex];
      const next = without.slice();
      next.splice(at, 0, fromIndex);
      return next;
    });
  }

  function permuteVisible(permute: (visible: number[]) => number[]) {
    setRackOrder((current) => {
      const visible = current.filter((i) => !usedRack.has(i));
      const nextVisible = permute(visible);
      let n = 0;
      return current.map((i) => (usedRack.has(i) ? i : nextVisible[n++]!));
    });
  }

  function sortVisibleRack() {
    const byDigit = new Map(rackTiles.map((tile) => [tile.index, tile]));
    permuteVisible((visible) =>
      sortRackTiles(visible.map((index) => byDigit.get(index)!)).map((tile) => tile.index),
    );
  }

  function shuffleVisibleRack() {
    permuteVisible((visible) => shuffle(visible));
  }

  function removePending(row: number, col: number) {
    setPending((current) => current.filter((p) => !(p.row === row && p.col === col)));
    setSelectedPending((current) =>
      current && current.row === row && current.col === col ? null : current,
    );
    setAssignBlank((current) =>
      current && current.row === row && current.col === col ? null : current,
    );
  }

  function undoPlacements() {
    setPending([]);
    setAssignBlank(null);
    setSelectedRack(null);
    setSelectedPending(null);
    setError(null);
  }

  function canSubmit() {
    return (
      yourTurn &&
      !swapMode &&
      !assignBlank &&
      pending.length > 0 &&
      preview !== null &&
      preview.ok
    );
  }

  async function onSubmit() {
    if (!canSubmit()) return;
    setError(null);
    try {
      await actions.submit(
        pending.map(({ row, col, digit, blank }) => ({ row, col, digit, blank })),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Move rejected.");
    }
  }

  async function onPass() {
    setError(null);
    try {
      await actions.pass();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not pass.");
    }
  }

  async function onForfeit() {
    setError(null);
    try {
      await actions.forfeit();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not forfeit.");
      setConfirmForfeit(false);
    }
  }

  async function onSwap() {
    if (!you || swapSelected.size === 0) return;
    const digits = [...swapSelected].map((i) => {
      const digit = you.rack[i];
      if (digit === undefined) {
        throw new Error("Selected tile is no longer on your rack.");
      }
      return digit;
    });
    setError(null);
    try {
      await actions.swap(digits);
      setSwapMode(false);
      setSwapSelected(new Set());
      setSelectedRack(null);
      setSelectedPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not swap.");
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (!canSubmit()) return;
      event.preventDefault();
      void onSubmit();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const history = useMemo(() => room.history ?? [], [room.history]);
  const owners = useMemo(() => {
    const byTone = new Map<string, Tone>();
    for (const [cell, owner] of deriveTileOwners(history)) {
      byTone.set(cell, toneFor(room.players, guestId, owner));
    }
    return byTone;
  }, [history, room.players, guestId]);
  const lastMove = room.lastMove;
  const lastTone = lastMove
    ? toneFor(room.players, guestId, lastMove.guestId)
    : undefined;
  const draftScore = pending.length > 0 && preview?.ok ? preview.score : null;
  const badges: CellBadge[] = [];
  if (lastMove?.kind === "play" && lastMove.placements.length > 0) {
    const anchor = [...lastMove.placements].sort(
      (a, b) => a.row - b.row || a.col - b.col,
    )[0]!;
    badges.push({
      row: anchor.row,
      col: anchor.col,
      text: `+${lastMove.score}`,
      kind: "last",
    });
  }
  if (draftScore !== null) {
    const anchor = [...pending].sort(
      (a, b) => b.row - a.row || b.col - a.col,
    )[0]!;
    badges.push({
      row: anchor.row,
      col: anchor.col,
      text: `+${draftScore}`,
      kind: "draft",
    });
  }
  const banner = statusText(room, guestId);

  return (
    <>
      <Scoreboard
        players={room.players}
        status={room.status}
        turnGuestId={room.turnGuestId}
        winnerGuestId={room.winnerGuestId ?? null}
        lastMove={room.lastMove}
        bagCount={room.bagCount}
        draftScore={draftScore}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
          {banner ? (
            <div className="flex flex-col gap-1">
              <p
                key={`${lastMove?.guestId}-${lastMove?.kind}-${lastMove?.score}-${room.turnGuestId}`}
                className="turn-banner rounded-md border border-[var(--accent)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                {banner}
              </p>
              <details className="text-sm text-[var(--muted)]">
                <summary className="w-fit cursor-pointer py-1 text-[var(--accent)]">
                  How to play
                </summary>
                <p className="pb-1">
                  Sequences of 3+ must be Fibonacci mod 10. Two tiles are legal
                  if they differ by 1 (9 and 0 wrap). Enter submits. Blanks are
                  wild and score 0.
                </p>
                <div className="py-1">
                  <TileCounts />
                </div>
              </details>
            </div>
          ) : null}
          {notice}
          <div className="-mx-3 -my-3 flex justify-center overflow-x-auto p-3">
            <Board
              board={room.board}
              blanks={room.blanks ?? []}
              pending={pending}
              selectedPending={selectedPending}
              lastPlacements={
                room.lastMove?.kind === "play" ? room.lastMove.placements : []
              }
              owners={owners}
              lastTone={lastTone}
              badges={badges}
              canPlace={
                canPlan && (selectedRack !== null || selectedPending !== null)
              }
              canDrop={canPlan}
              mutedPending={!yourTurn}
              onPlace={placeOnBoard}
              onDropTile={dropOnBoard}
              onPendingClick={onPendingClick}
            />
          </div>

          {isPlayer && room.status === "active" ? (
            <div className="flex flex-col items-center gap-4">
              {swapMode ? (
                <p className="rounded-md border border-[var(--accent)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--accent)]">
                  Swap mode: click one or more rack tiles to select them, then
                  confirm to discard and draw replacements. This uses your turn.
                </p>
              ) : null}
              <div className="flex flex-col items-center gap-2 sm:flex-row">
                <Rack
                  slots={you?.rack.length}
                  tiles={rackTiles}
                  selected={
                    swapMode
                      ? swapSelected
                      : selectedRack !== null
                        ? new Set([selectedRack])
                        : new Set()
                  }
                  disabled={false}
                  muted={!yourTurn}
                  draggableTiles={canPlan}
                  onToggle={toggleRack}
                  onDropPending={(payload) =>
                    removePending(payload.fromRow, payload.fromCol)
                  }
                  onReorder={reorderRack}
                />
                <div className="flex gap-2 sm:flex-col">
                  <button
                    type="button"
                    disabled={rackTiles.length < 2 || swapMode}
                    onClick={sortVisibleRack}
                    className="min-h-11 rounded-md border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-40"
                  >
                    Sort rack
                  </button>
                  <button
                    type="button"
                    disabled={rackTiles.length < 2 || swapMode}
                    onClick={shuffleVisibleRack}
                    className="min-h-11 rounded-md border border-[var(--border)] px-3 py-2 text-sm disabled:opacity-40"
                  >
                    Shuffle rack
                  </button>
                </div>
              </div>
              <div className="flex w-full flex-col items-center gap-2 max-sm:sticky max-sm:bottom-0 max-sm:z-20 max-sm:-mx-4 max-sm:border-t max-sm:border-[var(--border)] max-sm:bg-[var(--background)]/95 max-sm:px-4 max-sm:pt-2 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:backdrop-blur">
                {pending.length > 0 ? (
                  <div className="flex w-full max-w-md flex-col items-center gap-1">
                    <p className="rounded-md bg-[var(--surface)] px-3 py-2 text-base font-medium text-[var(--accent)]">
                      Current score: {preview?.ok ? preview.score : "—"}
                    </p>
                    {preview && !preview.ok ? (
                      <p className="text-center text-sm text-red-300">{preview.error}</p>
                    ) : null}
                  </div>
                ) : null}
                <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-center">
                  <button
                  type="button"
                  disabled={!canSubmit()}
                  onClick={onSubmit}
                  className="col-span-2 min-h-12 rounded-md bg-[var(--accent)] px-4 py-2 font-medium text-[var(--accent-ink)] disabled:opacity-40 sm:col-auto sm:min-h-0"
                >
                  Submit
                  {preview?.ok ? ` +${preview.score}` : ""}
                  <span className="ml-2 text-xs font-normal opacity-70">
                    Enter
                  </span>
                </button>
                <button
                  type="button"
                  disabled={!canPlan || (pending.length === 0 && !assignBlank)}
                  onClick={undoPlacements}
                  className="min-h-11 rounded-md border border-[var(--border)] px-4 py-2 disabled:opacity-40"
                >
                  Recall Tiles
                </button>
                <button
                  type="button"
                  disabled={!yourTurn || pending.length > 0}
                  onClick={onPass}
                  className="min-h-11 rounded-md border border-[var(--border)] px-4 py-2 disabled:opacity-40"
                >
                  Pass
                </button>
                <button
                  type="button"
                  disabled={
                    !yourTurn ||
                    pending.length > 0 ||
                    (!swapMode &&
                      (room.bagCount < 8 || room.lastSwapGuestId === guestId))
                  }
                  title={
                    room.lastSwapGuestId === guestId
                      ? "You cannot swap on consecutive turns"
                      : room.bagCount < 8
                        ? "Swaps require more than 7 tiles in the bag"
                        : undefined
                  }
                  onClick={() => {
                    setSwapMode((mode) => !mode);
                    setSwapSelected(new Set());
                    setSelectedRack(null);
                    setSelectedPending(null);
                    setError(null);
                  }}
                  className={`min-h-11 rounded-md border px-4 py-2 disabled:opacity-40 ${
                    swapMode
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-[var(--border)]"
                  }`}
                >
                  {swapMode ? "Cancel swap" : "Swap"}
                </button>
                {swapMode ? (
                  <button
                    type="button"
                    disabled={swapSelected.size === 0}
                    onClick={() => void onSwap()}
                    className="col-span-2 min-h-11 rounded-md bg-[var(--accent)] px-4 py-2 font-medium text-[var(--accent-ink)] disabled:opacity-40 sm:col-auto sm:min-h-0"
                  >
                    Confirm swap ({swapSelected.size})
                  </button>
                ) : null}
                {confirmForfeit ? (
                  <>
                    <button
                      type="button"
                      onClick={onForfeit}
                      className="min-h-11 rounded-md border border-red-400 px-4 py-2 text-red-300"
                    >
                      Confirm forfeit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmForfeit(false)}
                      className="min-h-11 rounded-md border border-[var(--border)] px-4 py-2"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmForfeit(true)}
                    className="min-h-11 rounded-md border border-[var(--border)] px-4 py-2"
                  >
                    Forfeit
                  </button>
                )}
                </div>
              </div>
            </div>
          ) : isPlayer ? (
            <Rack
              slots={you?.rack.length}
              tiles={
                rackTiles.length > 0
                  ? rackTiles
                  : (you?.rack ?? []).map((digit, index) => ({ index, digit }))
              }
              selected={new Set()}
              disabled
              draggableTiles={room.status !== "finished"}
              onToggle={() => {}}
              onReorder={reorderRack}
            />
          ) : room.status === "active" ? (
            <p className="text-center text-sm text-[var(--muted)]">
              This room is full.
            </p>
          ) : null}

          {assignBlank ? (
            <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/50 px-4">
              <div className="w-full max-w-xs rounded-md border border-[var(--border)] bg-[var(--background)] p-4">
                <p className="mb-3 text-sm text-[var(--muted)]">
                  Choose a digit for this blank.
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {Array.from({ length: 10 }, (_, digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() =>
                        placeTile(
                          assignBlank.row,
                          assignBlank.col,
                          assignBlank.rackIndex,
                          digit,
                        )
                      }
                      className="rounded-md bg-[var(--tile)] py-2 font-semibold text-[var(--tile-ink)]"
                    >
                      {digit}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setAssignBlank(null)}
                  className="mt-3 w-full rounded-md border border-[var(--border)] px-3 py-1.5 text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}

          {error ? (
            <p className="text-center text-sm text-red-300">{error}</p>
          ) : null}
        </div>
        <aside className="flex min-w-0 flex-col gap-3">
          <ScoreHistory
            history={history}
            guestId={guestId}
            players={room.players}
            status={room.status}
            previousGame={room.previousGame}
            board={room.board}
            blanks={room.blanks ?? []}
            draft={
              pending.length > 0
                ? {
                    // Board order (reading order), not the order tiles were placed.
                    digits: placementDigits(pending),
                    score: draftScore,
                    placements: pending.map(({ row, col, digit, blank }) => ({
                      row,
                      col,
                      digit,
                      blank,
                    })),
                  }
                : null
            }
          />
          {aside}
        </aside>
      </div>
    </>
  );
}
