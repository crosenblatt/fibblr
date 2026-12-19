"use client";

import { useMemo, useState } from "react";
import {
  emptyBlanks,
  emptyBoard,
  explainPlay,
  previewPlay,
  type Placement,
  type ScoreBreakdown,
  type ScoreLineExplain,
} from "@/lib/game";
import { placementDigits, runningTotals, toneFor, type HistoryMove } from "@/lib/game/standings";

type HistoryEntry = HistoryMove & { name: string; at: number };

export type Draft = {
  digits: number[];
  /** Score of the draft, or null while it is not a valid play. */
  score: number | null;
  placements?: Placement[];
};

export type PreviousGame = {
  finishedAt: number;
  winnerGuestId: string | null;
  endedBy: "play" | "pass" | "swap" | "forfeit";
  players: { guestId: string; name: string; score: number }[];
};

function previousGameSummary(previousGame: PreviousGame, guestId: string): string {
  const you = previousGame.players.find((player) => player.guestId === guestId);
  const opponent = previousGame.players.find((player) => player.guestId !== guestId);
  const yourScore = you?.score ?? previousGame.players[0]?.score ?? 0;
  const theirScore = opponent?.score ?? previousGame.players[1]?.score ?? 0;
  const opponentName = opponent?.name ?? "Opponent";
  const forfeit = previousGame.endedBy === "forfeit" ? " by forfeit" : "";
  if (previousGame.winnerGuestId === null) {
    return `Last game ended in a draw, ${yourScore}–${theirScore}.`;
  }
  if (you && previousGame.winnerGuestId === you.guestId) {
    return `Last game: you won ${yourScore}–${theirScore}${forfeit}.`;
  }
  if (you) {
    return `Last game: ${opponentName} won ${theirScore}–${yourScore}${forfeit}.`;
  }
  const winner = previousGame.players.find(
    (player) => player.guestId === previousGame.winnerGuestId,
  );
  return winner
    ? `Last game: ${winner.name} won ${winner.score}–${
        previousGame.players.find((player) => player.guestId !== winner.guestId)
          ?.score ?? 0
      }${forfeit}.`
    : `Last game ended ${yourScore}–${theirScore}.`;
}

function tileTerm(tile: ScoreLineExplain["tiles"][number]): string {
  const face = tile.blank ? "blank 0" : String(tile.face);
  if (tile.letterMult === 1) return face;
  return `${face}×${tile.letterMult} (${tile.premium})`;
}

function lineSummary(line: ScoreLineExplain): string {
  const tiles = line.tiles.map(tileTerm).join(" + ");
  if (line.wordMult === 1) return `${tiles} = ${line.score}`;
  const premiums = line.wordPremiums.map((premium) => premium.label).join(" × ");
  return `${tiles} = ${line.sum}, then ${premiums} → ${line.score}`;
}

function BreakdownBox({ breakdown }: { breakdown: ScoreBreakdown }) {
  return (
    <div className="mt-2 rounded-md border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 text-[12px] leading-5 text-[var(--muted)]">
      {breakdown.lines.map((line, index) => (
        <p key={`${line.digits.join("-")}-${index}`}>
          <span className="font-medium text-[var(--foreground)]">
            {line.digits.join("-")}
          </span>
          {": "}
          {lineSummary(line)}
        </p>
      ))}
      {breakdown.bingo > 0 ? <p>All 7 tiles: +{breakdown.bingo}</p> : null}
      <p className="font-medium text-[var(--accent)]">Total {breakdown.total}</p>
    </div>
  );
}

function Chips({
  digits,
  draft = false,
}: {
  digits: number[];
  draft?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {digits.map((digit, i) => (
        <span
          key={i}
          className={`flex h-7 w-6 items-center justify-center rounded-[3px] text-sm font-bold text-[var(--tile-ink)] ${
            draft ? "bg-[var(--tile-draft)]" : "bg-[var(--tile)]"
          }`}
        >
          {digit}
        </span>
      ))}
    </div>
  );
}

function Row({
  tone,
  who,
  body,
  points,
  caption,
  draft = false,
  expanded = false,
  onToggle,
  breakdown,
}: {
  tone: "you" | "opp";
  who: string;
  body: React.ReactNode;
  points: string;
  caption?: string | null;
  draft?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
  breakdown?: ScoreBreakdown | null;
}) {
  const clickable = Boolean(onToggle && breakdown);
  return (
    <li
      className={`border-b border-[var(--divider)] px-4 py-3 last:border-b-0 ${
        draft
          ? "bg-[var(--surface-raised)] outline-1 -outline-offset-4 outline-[var(--accent)] outline-dashed"
          : ""
      }`}
    >
      <div
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        onClick={clickable ? onToggle : undefined}
        onKeyDown={
          clickable
            ? (event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onToggle?.();
                }
              }
            : undefined
        }
        className={`grid grid-cols-[6px_1fr_auto] items-center gap-3 ${
          clickable ? "cursor-pointer" : ""
        }`}
      >
        <span
          aria-hidden
          className={`h-full min-h-8 rounded ${tone === "you" ? "bg-[var(--accent)]" : "bg-[var(--opp)]"}`}
        />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="truncate text-[13px] text-[var(--muted-3)]">{who}</span>
          {body}
        </div>
        <div className="text-right tabular-nums">
          <div
            className={`font-bold ${points.startsWith("+") ? "text-2xl" : "text-base"} leading-none`}
          >
            {points}
          </div>
          {caption ? (
            <div className="mt-1 text-[11px] text-[var(--muted-2)]">{caption}</div>
          ) : null}
        </div>
      </div>
      {expanded && breakdown ? <BreakdownBox breakdown={breakdown} /> : null}
    </li>
  );
}

function replayBreakdowns(history: HistoryEntry[]): (ScoreBreakdown | null)[] {
  let board = emptyBoard();
  let blanks = emptyBlanks();
  let trustworthy = true;
  return history.map((entry) => {
    if (entry.kind !== "play") return null;
    if (!trustworthy) return null;
    const explained = explainPlay(board, entry.placements, blanks);
    const preview = previewPlay(board, entry.placements, blanks);
    if (!explained || !preview.ok || explained.total !== entry.score) {
      trustworthy = false;
      return null;
    }
    board = preview.board;
    blanks = preview.blanks;
    return explained;
  });
}

export function ScoreHistory({
  history,
  guestId,
  players,
  status,
  draft,
  previousGame,
  board,
  blanks,
}: {
  history: HistoryEntry[];
  guestId: string;
  players: { guestId: string; score: number }[];
  status: string;
  draft: Draft | null;
  previousGame?: PreviousGame | null;
  board: (number | null)[];
  blanks: boolean[];
}) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const playBreakdowns = useMemo(() => replayBreakdowns(history), [history]);
  const draftBreakdown = useMemo(() => {
    if (!draft?.placements || draft.score === null) return null;
    return explainPlay(board, draft.placements, blanks);
  }, [board, blanks, draft]);

  // Totals are reconstructed from current scores, which only match the sum of
  // plays while the game is running (finished games add rack adjustments).
  const totals =
    status !== "active"
      ? null
      : runningTotals(
          history,
          Object.fromEntries(players.map((p) => [p.guestId, p.score])),
        );
  const entries = history.map((entry, i) => ({
    entry,
    index: i,
    total: totals?.[i] ?? null,
    breakdown: playBreakdowns[i] ?? null,
  }));
  entries.reverse();

  function toggle(key: string) {
    setOpenKey((current) => (current === key ? null : key));
  }

  return (
    <section className="flex max-h-[28rem] min-h-40 flex-col rounded-[10px] border border-[var(--border)] bg-[var(--surface)]">
      <h2 className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 text-sm font-semibold text-[var(--accent)]">
        <span>Move log</span>
        <span className="text-xs font-normal text-[var(--muted-2)]">newest first</span>
      </h2>
      <ol className="flex-1 overflow-y-auto text-sm">
        {draft ? (
          <Row
            draft
            tone="you"
            who="You (draft)"
            body={<Chips draft digits={draft.digits} />}
            points={draft.score !== null ? `+${draft.score}` : "—"}
            caption={draft.score !== null ? "preview · click for scoring" : "not valid yet"}
            expanded={openKey === "draft"}
            onToggle={draftBreakdown ? () => toggle("draft") : undefined}
            breakdown={draftBreakdown}
          />
        ) : null}
        {entries.length === 0 && !draft && !previousGame ? (
          <li className="px-4 py-3 text-[var(--muted)]">No plays yet.</li>
        ) : (
          entries.map(({ entry, total, index, breakdown }) => {
            const who = entry.guestId === guestId ? "You" : entry.name;
            const tone = toneFor(players, guestId, entry.guestId);
            const caption = total === null ? null : `total ${total}`;
            const key = `${entry.at}-${entry.guestId}-${index}`;
            if (entry.kind === "play") {
              const digits = placementDigits(entry.placements);
              return (
                <Row
                  key={key}
                  tone={tone}
                  who={who}
                  body={<Chips digits={digits} />}
                  points={`+${entry.score}`}
                  caption={
                    breakdown
                      ? `${caption ? `${caption} · ` : ""}click for scoring`
                      : caption
                  }
                  expanded={openKey === key}
                  onToggle={breakdown ? () => toggle(key) : undefined}
                  breakdown={breakdown}
                />
              );
            }
            const verb =
              entry.kind === "pass"
                ? "passed"
                : entry.kind === "swap"
                  ? "swapped tiles"
                  : "forfeited";
            const short =
              entry.kind === "pass"
                ? "pass"
                : entry.kind === "swap"
                  ? "swap"
                  : "forfeit";
            return (
              <Row
                key={key}
                tone={tone}
                who={who}
                body={<span className="text-[var(--foreground)]">{verb}</span>}
                points={short}
                caption={caption}
              />
            );
          })
        )}
        {previousGame ? (
          <Row
            tone="you"
            who="Previous game"
            body={
              <span className="text-[var(--foreground)]">
                {previousGameSummary(previousGame, guestId)}
              </span>
            }
            points="result"
          />
        ) : null}
      </ol>
    </section>
  );
}
