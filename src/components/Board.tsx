import { BOARD_SIZE, idx, premiumAt } from "@/lib/game";
import { clearTileDrag, peekTileDrag, readTileDrag, setTileDrag, type TileDrag } from "@/lib/drag";
import { TileFace } from "@/components/TileFace";
import type { Tone } from "@/lib/game/standings";
import { useEffect, useRef, useState } from "react";

type PendingCell = {
  row: number;
  col: number;
  digit: number;
  rackIndex: number;
  blank?: boolean;
};

const premiumClass: Record<string, string> = {
  none: "bg-[var(--board)]",
  dl: "bg-[var(--dl)]",
  tl: "bg-[var(--tl)]",
  dw: "bg-[var(--dw)]",
  tw: "bg-[var(--tw)]",
  center: "bg-[var(--center)]",
};

const premiumLabel: Record<string, string> = {
  none: "",
  dl: "2L",
  tl: "3L",
  dw: "2W",
  tw: "3W",
  center: "★",
};

export type CellBadge = {
  row: number;
  col: number;
  text: string;
  kind: "last" | "draft";
};

type Props = {
  board: (number | null)[];
  blanks: boolean[];
  pending: PendingCell[];
  selectedPending: { row: number; col: number } | null;
  lastPlacements: { row: number; col: number }[];
  /** "row,col" -> who placed the tile. Tiles missing from the map (older than the capped history) get a neutral edge. */
  owners?: Map<string, Tone>;
  /** Tone of the player who made the last play. */
  lastTone?: Tone;
  /** Score pills anchored to the last play and to the current draft. */
  badges?: CellBadge[];
  canPlace: boolean;
  canDrop: boolean;
  /** Gray out unsubmitted draft tiles, used while planning off-turn. */
  mutedPending?: boolean;
  onPlace: (row: number, col: number) => void;
  onDropTile: (row: number, col: number, payload: TileDrag) => void;
  onPendingClick: (row: number, col: number) => void;
};

export function Board({
  board,
  blanks,
  pending,
  selectedPending,
  lastPlacements,
  owners,
  lastTone,
  badges = [],
  canPlace,
  canDrop,
  mutedPending = false,
  onPlace,
  onDropTile,
  onPendingClick,
}: Props) {
  const pendingAt = new Map(
    pending.map((p) => [`${p.row},${p.col}`, p] as const),
  );
  const badgeAt = new Map<string, CellBadge>(
    badges.map((b) => [`${b.row},${b.col}`, b]),
  );
  const lastAt = new Set(lastPlacements.map((p) => `${p.row},${p.col}`));
  const dragged = useRef(false);
  const [dropAt, setDropAt] = useState<string | null>(null);

  useEffect(() => {
    function onEnd() {
      setDropAt(null);
      window.setTimeout(() => clearTileDrag(), 50);
    }
    window.addEventListener("dragend", onEnd);
    return () => window.removeEventListener("dragend", onEnd);
  }, []);

  return (
    <div
      className="inline-grid gap-px rounded-md bg-[var(--board-edge)] p-1"
      style={{ gridTemplateColumns: "repeat(15, minmax(0, 1fr))" }}
      onDragOver={(event) => {
        if (!canDrop || !peekTileDrag()) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }}
    >
      {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => {
        const row = Math.floor(i / BOARD_SIZE);
        const col = i % BOARD_SIZE;
        const premium = premiumAt(row, col);
        const committed = board[idx(row, col)];
        const ghost = pendingAt.get(`${row},${col}`);
        const digit = ghost?.digit ?? committed;
        const isBlank =
          ghost !== undefined ? Boolean(ghost.blank) : blanks[idx(row, col)] === true;
        const spent = committed !== null;
        const visualPremium = spent ? "none" : premium;
        const isLast = lastAt.has(`${row},${col}`);
        const empty = committed === null && ghost === undefined;
        const acceptsDrop = canDrop && (empty || ghost !== undefined);
        const cellKey = `${row},${col}`;
        const badge = badgeAt.get(cellKey);
        const isDropTarget = acceptsDrop && dropAt === cellKey;

        return (
          <div
            key={i}
            role="gridcell"
            draggable={Boolean(ghost) && canDrop}
            onClick={() => {
              if (dragged.current) {
                dragged.current = false;
                return;
              }
              if (ghost !== undefined) onPendingClick(row, col);
              else if (committed === null && canPlace) onPlace(row, col);
            }}
            onDragStart={(event) => {
              if (!ghost) return;
              dragged.current = true;
              setTileDrag(event, {
                source: "pending",
                rackIndex: ghost.rackIndex,
                digit: ghost.digit,
                blank: ghost.blank,
                fromRow: row,
                fromCol: col,
              });
            }}
            onDragEnter={(event) => {
              if (!acceptsDrop) return;
              event.preventDefault();
              setDropAt(cellKey);
            }}
            onDragOver={(event) => {
              if (!acceptsDrop) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              if (dropAt !== cellKey) setDropAt(cellKey);
            }}
            onDragLeave={(event) => {
              const next = event.relatedTarget as Node | null;
              if (next && event.currentTarget.contains(next)) return;
              setDropAt((current) => (current === cellKey ? null : current));
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setDropAt(null);
              if (!acceptsDrop) return;
              const payload = readTileDrag(event);
              clearTileDrag();
              if (!payload) return;
              onDropTile(row, col, payload);
            }}
            className={`board-cell relative flex cursor-pointer items-center justify-center text-[10px] font-semibold text-[var(--board-ink)] sm:text-xs ${premiumClass[visualPremium]} ${
              ghost !== undefined
                ? selectedPending?.row === row && selectedPending?.col === col
                  ? "ring-2 ring-[var(--accent)] ring-inset"
                  : "ring-2 ring-[var(--background)] ring-inset"
                : ""
            } ${isDropTarget ? "drop-target-cell" : ""}`}
            aria-label={`Row ${row + 1} column ${col + 1}${isLast ? ", last play" : ""}${
              badge
                ? `, ${badge.kind === "draft" ? "draft score" : "score"} ${badge.text}`
                : ""
            }${
              selectedPending?.row === row && selectedPending?.col === col
                ? ", selected"
                : ""
            }`}
          >
            {digit !== null && digit !== undefined ? (
              <TileFace
                digit={digit}
                blank={isBlank}
                lastPlay={isLast && ghost === undefined}
                draft={ghost !== undefined && !mutedPending}
                muted={mutedPending && ghost !== undefined}
                tone={
                  ghost !== undefined
                    ? "you"
                    : isLast
                      ? lastTone
                      : owners
                        ? (owners.get(cellKey) ?? "unknown")
                        : undefined
                }
              />
            ) : (
              <span className="pointer-events-none opacity-80">
                {premiumLabel[premium]}
              </span>
            )}
            {badge ? (
              <span
                aria-hidden
                className={`pointer-events-none absolute z-[3] rounded-full px-1 text-[9px] leading-4 font-bold whitespace-nowrap shadow sm:px-1.5 sm:text-xs ${
                  badge.kind === "draft"
                    ? "-right-1.5 -bottom-2.5 bg-[var(--accent)] text-[var(--accent-ink)] sm:-right-2 sm:-bottom-3"
                    : `-top-2.5 -right-1.5 sm:-top-3 sm:-right-2 ${lastTone === "opp" ? "bg-[var(--opp)]" : "bg-[var(--accent)]"} text-[var(--accent-ink)]`
                }`}
              >
                {badge.text}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
